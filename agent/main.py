import json
from pathlib import Path

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import Agent, AgentSession, JobContext
from livekit.plugins import openai

# 環境変数を読み込み（ルートの.env.local）
load_dotenv(Path(__file__).parent.parent / ".env.local")

# JSONファイルからデータを読み込み
BASE_DIR = Path(__file__).parent

with open(BASE_DIR / "users.json", "r", encoding="utf-8") as f:
    USERS = json.load(f)["users"]

with open(BASE_DIR / "fortune_tellers.json", "r", encoding="utf-8") as f:
    FORTUNE_TELLERS = json.load(f)["fortune_tellers"]


def get_user(user_id: str) -> dict:
    """ユーザー情報を取得"""
    return USERS.get(
        user_id,
        {
            "name": "ゲスト",
            "age": 0,
            "gender": "不明",
            "birthday": "不明",
            "zodiac": "不明",
        },
    )


def get_fortune_teller(fortune_teller_id: str) -> dict:
    """占い師情報を取得"""
    return FORTUNE_TELLERS.get(fortune_teller_id, FORTUNE_TELLERS["teller_001"])


class FortuneTellerAgent(Agent):
    """占い師Agent"""

    def __init__(self, user: dict, fortune_teller: dict) -> None:
        instructions = f"""
{fortune_teller["prompt"]}

# お客様情報
- お名前: {user["name"]}
- 年齢: {user["age"]}歳
- 性別: {user["gender"]}
- 生年月日: {user["birthday"]}
- 星座: {user["zodiac"]}

# 占いの進め方
1. まずお客様に挨拶をして、今日のお悩みを聞いてください
2. お客様の星座や生年月日を参考に占いを行ってください
3. 具体的なアドバイスと前向きなメッセージを伝えてください

# 注意事項
- 音声で話すので、箇条書きや記号は使わず、自然な話し言葉で応答してください
- 絵文字やアスタリスクは使用しないでください
"""
        super().__init__(instructions=instructions)


# Agent Server
server = agents.AgentServer()


@server.rtc_session(agent_name="fortune-teller")
async def entrypoint(ctx: JobContext):
    """Agentのエントリーポイント"""
    # ルームに接続
    await ctx.connect()

    # 参加者を待機
    participant = await ctx.wait_for_participant()

    # JWTから情報を取得
    user_id = participant.identity
    fortune_teller_id = participant.attributes.get("fortune_teller_id", "teller_001")

    # データを取得
    user = get_user(user_id)
    fortune_teller = get_fortune_teller(fortune_teller_id)

    print(f"[Agent] User: {user['name']} (ID: {user_id})")
    print(f"[Agent] Fortune Teller: {fortune_teller['name']} (ID: {fortune_teller_id})")
    print(f"[Agent] Voice: {fortune_teller['voice']}")

    # セッション開始
    session = AgentSession(
        llm=openai.realtime.RealtimeModel(
            voice=fortune_teller["voice"],
            model="gpt-4o-realtime-preview",
            temperature=0.8,
        )
    )

    await session.start(
        room=ctx.room,
        agent=FortuneTellerAgent(user, fortune_teller),
    )


if __name__ == "__main__":
    agents.cli.run_app(server)
