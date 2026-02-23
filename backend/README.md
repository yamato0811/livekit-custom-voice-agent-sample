# Backend

FastAPI で LiveKit 接続用 JWT を発行する補助APIです。

## 役割

- `POST /livekit/token`
- 入力: `user_id`, `fortune_teller_id`
- 出力: `token`, `url`
- token には以下を埋め込み
  - identity = `user_id`
  - attributes = `{ fortune_teller_id }`
  - room_config（agent dispatch）

実装: `backend/main.py`

## 起動

前提: ルート `.env.local` に LiveKit の資格情報があること

```bash
cd backend
uv sync
uv run uvicorn main:app --reload --port 8000
```

## フロント連携

デフォルトでは front 側 API Route でトークンを発行します。  
この backend を使う場合は `front/app/api/connection-details/route.ts` の `fetch` 先を backend に変更してください。
