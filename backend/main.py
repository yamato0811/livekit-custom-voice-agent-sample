import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from livekit import api
from pydantic import BaseModel

load_dotenv(Path(__file__).parent.parent / ".env.local")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TokenRequest(BaseModel):
    user_id: str
    fortune_teller_id: str


AGENT_NAME = "fortune-teller"


@app.post("/livekit/token")
async def get_token(req: TokenRequest):
    token = (
        api.AccessToken(
            os.getenv("LIVEKIT_API_KEY"),
            os.getenv("LIVEKIT_API_SECRET"),
        )
        .with_identity(req.user_id)
        .with_grants(api.VideoGrants(room_join=True, room="fortune-room"))
        .with_attributes({"fortune_teller_id": req.fortune_teller_id})
        .with_room_config(api.RoomConfiguration(agents=[api.RoomAgentDispatch(agent_name=AGENT_NAME)]))
        .to_jwt()
    )
    return {"token": token, "url": os.getenv("LIVEKIT_URL")}
