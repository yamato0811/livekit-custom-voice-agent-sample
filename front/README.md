# Frontend

音声占いアプリのフロントエンド（Next.js）です。

## できること

- ユーザー選択
- 占い師選択
- LiveKit セッション接続
- 選択内容をトークン発行時に送信
  - `user_id`
  - `fortune_teller_id`

## 技術スタック

- Next.js
- React
- LiveKit Client / Components
- Tailwind CSS

## トークン発行（現状）

現在は Next.js API Route で発行しています。

- 実装: `app/api/connection-details/route.ts`

必要に応じて `backend` の `/livekit/token` を利用する構成にも変更できます。

## セットアップ

### 1. 環境変数

`front/.env.local` を作成:

```env
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_URL=wss://<your-project>.livekit.cloud
```

### 2. 起動

```bash
cd front
pnpm install
pnpm dev
```

`http://localhost:3000` を開いて利用してください。

## 主要ファイル

- `components/app/app.tsx`: 選択状態管理とトークン取得
- `components/app/welcome-view.tsx`: ユーザー/占い師選択UI
- `app/api/connection-details/route.ts`: LiveKit JWT発行
