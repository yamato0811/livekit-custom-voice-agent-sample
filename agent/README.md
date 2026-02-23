# Agent

LiveKit Agents で動く占い師エージェントです。

## 役割

- 参加者の `identity` を `user_id` として扱う
- 参加者 attributes の `fortune_teller_id` を使って占い師設定を選択
- 占い師ごとの `prompt` と `voice` を使って RealtimeModel を起動

実装: `agent/main.py`

## 設定ファイル

- `users.json`: ユーザー情報（名前・年齢・性別・生年月日・星座）
- `fortune_tellers.json`: 占い師情報（名前・prompt・voice）

## 起動

前提: ルート `.env.local` に LiveKit の資格情報があること

```bash
cd agent
uv sync
uv run python main.py dev
```

本番相当で起動する場合:

```bash
uv run python main.py start
```

LiveKit Cloud などに Agent をデプロイ済みの場合は、このローカル起動手順は不要です。

## カスタマイズ

- 占い師の口調・役割を変える: `fortune_tellers.json` の `prompt`
- 声を変える: `fortune_tellers.json` の `voice`
- ユーザー項目を増やす: `users.json` と `main.py` の instructions 組み立て
