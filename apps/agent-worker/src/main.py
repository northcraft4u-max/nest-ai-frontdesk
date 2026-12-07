import asyncio
import json
import logging
import os
from dotenv import load_dotenv
from livekit.agents import Agent, AgentSession, JobContext, WorkerOptions, cli
from livekit.agents.voice.room_io import RoomOptions
from livekit.plugins import google, openai, silero

from config_loader import load_niche_config
from niches.workshop_desk.prompt import build_workshop_agent_instructions
from niches.workshop_desk.tools import WorkshopToolContext
from session_client import SessionClient

load_dotenv()
logger = logging.getLogger("nest-agent-worker")
logger.setLevel(logging.INFO)


def has_valid_key(env_name: str) -> bool:
    val = os.getenv(env_name, "").strip()
    return bool(val) and not val.startswith("your_")


def build_session_and_mode() -> tuple[AgentSession, bool]:
    if has_valid_key("OPENAI_API_KEY"):
        try:
            logger.info("Starting AgentSession with OpenAI STT (en) + LLM + TTS.")
            return (
                AgentSession(
                    vad=silero.VAD.load(min_speech_duration=0.15, min_silence_duration=0.35),
                    stt=openai.STT(model="gpt-4o-mini-transcribe", language="en"),
                    llm=openai.LLM(model="gpt-4o-mini", temperature=0.3),
                    tts=openai.TTS(model="tts-1", voice="alloy", speed=1.05),
                    turn_handling={
                        "endpointing": {"min_delay": 0.35, "max_delay": 1.2},
                    },
                ),
                False,
            )
        except Exception:
            logger.exception("OpenAI session setup failed; trying Gemini Realtime fallback.")
            if not has_valid_key("GOOGLE_API_KEY"):
                raise

    if has_valid_key("GOOGLE_API_KEY"):
        logger.info("Starting AgentSession with Gemini Realtime Native Audio.")
        return (
            AgentSession(
                llm=google.realtime.RealtimeModel(
                    voice="Puck",
                ),
            ),
            True,
        )

    raise RuntimeError(
        "Configure OPENAI_API_KEY or GOOGLE_API_KEY in apps/agent-worker/.env before starting the worker."
    )


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    existing_agents = [
        p.identity
        for p in ctx.room.remote_participants.values()
        if p.identity.startswith("agent-")
    ]
    if existing_agents:
        logger.info("Skipping duplicate agent; already in room %s: %s", ctx.room.name, existing_agents)
        return
    config = load_niche_config("workshop_desk")
    session_client = SessionClient()

    session_id = f"sess_{ctx.room.name}"
    meta_raw = ctx.room.metadata or "{}"
    try:
        meta = json.loads(meta_raw)
        if isinstance(meta, dict) and meta.get("session_id"):
            session_id = str(meta["session_id"])
    except json.JSONDecodeError:
        pass

    await session_client.upsert_session(
        {
            "id": session_id,
            "client_id": config["client_id"],
            "project": config["project_key"],
            "channel": "video",
            "room_name": ctx.room.name,
            "agent_state": "listening",
        }
    )

    tool_ctx = WorkshopToolContext(
        session_id=session_id,
        client_id=config["client_id"],
        project=config["project_key"],
    )

    instructions = build_workshop_agent_instructions(
        client_name=config["demo_client"]["name"],
        city=config["demo_client"]["city"],
    )

    agent = Agent(
        instructions=instructions,
        tools=tool_ctx.create_tools(),
    )
    agent_session, is_realtime = build_session_and_mode()

    await agent_session.start(
        agent=agent,
        room=ctx.room,
        room_options=RoomOptions(close_on_disconnect=False),
    )
    await asyncio.sleep(0.5)

    greeting_text = (
        f"Hello, you've reached {config['demo_client']['name']}. I'm an AI assistant. "
        "May we record this session for quality and training?"
    )
    try:
        if is_realtime:
            await agent_session.generate_reply(
                instructions=f"Say this exact greeting once: {greeting_text}"
            )
        else:
            await agent_session.say(greeting_text, allow_interruptions=False)
    except RuntimeError:
        logger.warning("Room closed while the initial greeting was starting; ending job cleanly.")
        return

    idle_since: float | None = None
    while True:
        if ctx.room.remote_participants:
            idle_since = None
        else:
            idle_since = idle_since or asyncio.get_running_loop().time()
            if asyncio.get_running_loop().time() - idle_since >= 20:
                logger.info("Room %s has been empty for 20 seconds; shutting down worker job.", ctx.room.name)
                ctx.shutdown()
                return
        await asyncio.sleep(1)


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, agent_name="nest-workshop-desk"))
