# livekit-custom-voice-agent-sample

LiveKit を使った「音声占い」サンプルです。  
ユーザー選択で参照プロフィールが変わり、占い師選択でシステムプロンプトと音声（voice）が切り替わります。

## 構成

- `front/`: Next.js フロントエンド（選択UI + LiveKit 接続）
- `agent/`: LiveKit Agents（占いロジック本体）
- `backend/`: FastAPI（任意。JWT発行API）
- `docs/`: 技術調査メモ

## 動作概要

1. `front` でユーザーID / 占い師IDを選択
2. 接続トークンを発行（デフォルトは `front/app/api/connection-details/route.ts`）
3. Agent 側で以下を適用
   - `user_id`（identity）からユーザー情報を取得
   - `fortune_teller_id`（attributes）から占い師設定を取得
   - 占い師ごとの `prompt` と `voice` を使って会話開始

## クイックスタート（ローカルでAgentを動かす場合）

前提:
- Node.js / pnpm
- Python 3.13+
- `uv`
- LiveKit の `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` / `LIVEKIT_URL`

### 1. 環境変数

`front/.env.local` を作成:

```env
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_URL=wss://<your-project>.livekit.cloud
```

`agent` / `backend` 用に、リポジトリルートにも `.env.local` を作成:

```env
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_URL=wss://<your-project>.livekit.cloud
```

### 2. Agent 起動

```bash
cd agent
uv sync
uv run python main.py dev
```

### 3. Front 起動

```bash
cd front
pnpm install
pnpm dev
```

ブラウザで `http://localhost:3000` を開いて、ユーザー・占い師を選んで通話開始してください。

## すでにAgentをデプロイ済みの場合

LiveKit Cloud などに Agent をデプロイ済みなら、ローカルで `agent` の起動は不要です。  
このリポジトリでは `front` だけ起動すれば接続確認できます。

```bash
cd front
pnpm install
pnpm dev
```

補足:
- ローカル開発: `uv run python main.py dev`
- 本番相当のローカル起動: `uv run python main.py start`
- 公式Quickstartでも Python Agent は `dev` / `start` モードでの実行が案内されています。
  - https://docs.livekit.io/agents/start/voice-ai-quickstart/

## トークン発行方式

デフォルトは `front` の API Route でトークン発行しています。

- デフォルト: `front/app/api/connection-details/route.ts`
- 代替: `backend/main.py` の `/livekit/token`

`backend` を使う場合は、`front/app/api/connection-details/route.ts` の `fetch` 先を backend URL に変更してください。

## 主要データ

- ユーザー情報: `agent/users.json`
- 占い師設定（prompt / voice）: `agent/fortune_tellers.json`

## 関連README

- `front/README.md`
- `agent/README.md`
- `backend/README.md`
