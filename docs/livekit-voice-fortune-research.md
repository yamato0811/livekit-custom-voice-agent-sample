# LiveKit 音声占い機能 技術調査

## 概要

LiveKitを活用した音声占い機能の実装に向けた技術調査ドキュメント。

---

## LiveKitアーキテクチャ

### LiveKit ServerとAgent Serverの関係

**LiveKit ServerとAgent Serverは別プロセス**として動作する。

```mermaid
flowchart TB
    subgraph Cloud["LiveKit Cloud / Self-hosted"]
        LK["LiveKit Server<br/>(WebRTC・ルーム管理)"]
    end

    subgraph AgentInfra["Agent Infrastructure"]
        AS["Agent Server<br/>(Python/Node.js)"]
        Job1["Job 1<br/>User: 田中<br/>占い師: ミラ<br/>Voice: alloy"]
        Job2["Job 2<br/>User: 鈴木<br/>占い師: リュウ<br/>Voice: echo"]
        AS -->|"サブプロセス"| Job1
        AS -->|"サブプロセス"| Job2
    end

    subgraph Backend["Backend (自前)"]
        API["FastAPI<br/>(JWT生成)"]
    end

    subgraph Client["Client"]
        App["フロントエンド<br/>(React Native等)"]
    end

    AS <-->|"WebSocket<br/>(登録・ディスパッチ)"| LK
    App -->|"1. トークン要求"| API
    API -->|"2. JWT返却<br/>(identity, attributes)"| App
    App <-->|"3. WebRTC接続"| LK
    Job1 <-->|"WebRTC"| LK
    Job2 <-->|"WebRTC"| LK
```

| コンポーネント | 役割 | デプロイ先 |
|--------------|------|----------|
| **LiveKit Server** | WebRTC接続管理、ルーム管理、メディアルーティング | LiveKit Cloud または自前インフラ |
| **Agent Server** | Agentコードの実行、ジョブ管理 | LiveKit Cloud または自前インフラ（別プロセス） |
| **Job** | 各ルーム/参加者ごとのAgentセッション（サブプロセス） | Agent Server上 |

> **ポイント**: 各Jobは独立したサブプロセスとして動作するため、**Jobごとに異なるシステムプロンプト・声・設定を持つAgentを生成可能**。1つのAgent Serverデプロイで複数ユーザーに個別対応できる。

### 動作フロー

1. **Agent Server登録**: Agent ServerがWebSocket経由でLiveKit Serverに登録し、待機
2. **ユーザー接続**: ユーザーがルームに接続
3. **ジョブディスパッチ**: LiveKit Serverが利用可能なAgent Serverにジョブを割り当て
4. **Jobプロセス起動**: Agent Serverがサブプロセスとしてジョブを起動し、ルームに参加

**参考**: https://docs.livekit.io/agents/server/lifecycle

---

## 1. ユーザーごとに異なるシステムプロンプト

### 結論

✅ **1つのAgentServerで複数ユーザーに対して個別のシステムプロンプト・声を設定可能**

AgentServer（プロセス）は1つだが、`@server.rtc_session` のハンドラは各ルーム/参加者ごとに個別に実行される。

```mermaid
block-beta
  columns 1
  block:server["AgentServer（1つのデプロイ）"]
    columns 3
    a["Session A\nUser: 田中\nPrompt: X"]
    b["Session B\nUser: 鈴木\nPrompt: Y"]
    c["Session C\nUser: 佐藤\nPrompt: Z"]
  end
```

---

### 1.1 各ユーザーの情報をシステムプロンプトに含める

**調査ポイント**
- LiveKit Agentsでの動的プロンプト設定方法
- セッション開始時にDBからユーザー情報を取得してプロンプトに反映する方法

**調査結果**

✅ **実現可能**

DBからユーザー情報を取得し、Agentのシステムプロンプトの変数に含めることでユーザーによってプロンプトを出し分けられる。

**参考**: https://docs.livekit.io/recipes/context_variables/

#### 実装例

```python
class ContextAgent(Agent):
    def __init__(self, user: dict) -> None:
        super().__init__(instructions=f"""
あなたは{user['name']}さん専用のアシスタント「りんちゃそ」です。

# ユーザー情報
- 名前: {user['name']}
- 年齢: {user['age']}歳
- 性別: {user['gender']}
- 性格: {user['personality']}
- 趣味: {user['hobbies']}
        """)

@server.rtc_session(agent_name="rinchaso-grok")
async def my_agent(ctx: JobContext):
    participant = await ctx.wait_for_participant()
    user = await get_user_info(participant.identity)

    session = AgentSession(llm=xai.realtime.RealtimeModel(voice="leo"))
    await session.start(room=ctx.room, agent=ContextAgent(user))


if __name__ == "__main__":
    cli.run_app(server)
```

---

### 1.2 アプリケーションのuser_idをフロントからAgentに渡す方法

**調査ポイント**
- アプリケーションのuser_idをフロントからどのように受け取るのか

**調査結果**

✅ **JWTトークンのidentityを使用**

LiveKitでは、ユーザーがルームに接続する際にJWTトークンが必要。
このトークン生成時に`identity`フィールドへuser_idを埋め込むことで、Agent側で取得可能。

**参考**: https://docs.livekit.io/frontends/build/authentication/custom/#manual-token-creation

#### 全体の流れ

> **アーキテクチャ補足**: LiveKit ServerとAgent Serverは**別プロセス**。Agent ServerはWebSocket経由でLiveKit Serverに登録し、ジョブをディスパッチされる。
> 参考: https://docs.livekit.io/agents/server/lifecycle

```mermaid
sequenceDiagram
    participant Front as ReactNative<br/>(フロント)
    participant API as FastAPI<br/>(バックエンド)
    participant LK as LiveKit Server
    participant AgentServer as Agent Server<br/>(別プロセス)

    Note over AgentServer,LK: 事前にWebSocketで登録・待機
    AgentServer->>LK: Agent Server登録

    Front->>API: トークン要求
    API->>API: JWT生成<br/>identity=user_id
    API-->>Front: token返却

    Front->>LK: ルーム接続
    LK->>AgentServer: ジョブディスパッチ
    AgentServer->>AgentServer: Jobプロセス起動<br/>identityからuser_id取得<br/>DBで検索
```

#### 実装例

**バックエンド（FastAPI）**
JWTトークン生成時にuser_idを埋め込む

```python
# main.py
from fastapi import FastAPI, Depends, HTTPException
from livekit import api
from .auth import get_current_user  # 認証ミドルウェア

app = FastAPI()

@app.post("/livekit/token")
async def get_livekit_token(user = Depends(get_current_user)):
    token = (
        api.AccessToken()
        .with_identity(user.id)
        .with_name(user.name)
        .with_grants(api.VideoGrants(
            room_join=True,
            room="my-room",
        ))
        .to_jwt()
    )

    return {
        "token": token,
        "url": os.getenv("LIVEKIT_URL"),
    }
```

**フロントエンド（Next.js例）**
バックエンドから取得したJWTトークンでLivekit Serverにアクセス

```typescript
// lib/livekit.ts
export async function getLivekitToken() {
  const res = await fetch('/api/livekit/token', {
    method: 'POST',
    credentials: 'include',
  });
  return res.json();
}

// components/VoiceAgent.tsx
'use client';

import { Room } from 'livekit-client';
import { getLivekitToken } from '@/lib/livekit';

export function VoiceAgent() {
  const connect = async () => {
    const { token, url } = await getLivekitToken();

    const room = new Room();
    await room.connect(url, token);
  };

  return <button onClick={connect}>接続</button>;
}
```

**Agent（Python）**
JWT tokenの中からuser_idを取得して、DBから情報取得

```python
@server.rtc_session(agent_name="rinchaso")
async def my_agent(ctx: JobContext):
    participant = await ctx.wait_for_participant()
    user_id = participant.identity  # ← FastAPIで設定したuser.idが取れる

    user = await get_user_info(user_id)
    # ...
```

---

### 1.3 占い師ごとに異なる口調プロンプト・声を設定する

**調査ポイント**
- ユーザーが選択した占い師によって占い師の声・プロンプトを変えるには？

**調査結果**

✅ **JWTのattributesに占い師IDを設定して、Agent側で取得**

`with_attributes()` という関数を使って、自由なattributesを設定できる。

**参考**:
- https://docs.livekit.io/transport/data/state/participant-attributes/
- https://github.com/livekit/python-sdks/blob/5227eeb8fc12421f3925e211a569709c54d9206d/tests/api/test_access_token.py#L22

#### 実装例

**バックエンド（FastAPI）**

```python
@app.post("/livekit/token")
async def get_livekit_token(
    fortune_teller_id: str,  # フロントから占い師IDを受け取る
    user = Depends(get_current_user)
):
    token = (
        api.AccessToken()
        .with_identity(user.id)
        .with_name(user.name)
        .with_attributes({
            "fortune_teller_id": fortune_teller_id  # ← 占い師IDを埋め込む
        })
        .with_grants(api.VideoGrants(room_join=True, room="my-room"))
        .to_jwt()
    )
    return {"token": token, "url": os.getenv("LIVEKIT_URL")}
```

**フロントエンド（Next.js）**

```typescript
const connect = async (fortuneTellerId: string) => {
  const { token, url } = await fetch('/api/livekit/token', {
    method: 'POST',
    body: JSON.stringify({ fortune_teller_id: fortuneTellerId }),
  }).then(r => r.json());

  await room.connect(url, token);
};

// ユーザーが占い師を選択したとき
<button onClick={() => connect("uranai_001")}>占い師A</button>
<button onClick={() => connect("uranai_002")}>占い師B</button>
```

**Agent（Python）**

```python
# 占い師データ
FORTUNE_TELLERS = {
    "uranai_001": {
        "name": "月影れいな",
        "voice": "alloy",
        "prompt": "あなたは神秘的で優しい占い師「月影れいな」です。丁寧な敬語で話し、星の導きを伝えます。"
    },
    "uranai_002": {
        "name": "炎龍マスター",
        "voice": "echo",
        "prompt": "あなたは情熱的な占い師「炎龍マスター」です。力強い口調で、運命を切り開く言葉を伝えます。"
    },
}

async def get_fortune_teller(fortune_teller_id: str) -> dict:
    # DBから取得する場合はここでクエリ
    return FORTUNE_TELLERS.get(fortune_teller_id, FORTUNE_TELLERS["uranai_001"])


class ContextAgent(Agent):
    def __init__(self, user: dict, fortune_teller: dict) -> None:
        super().__init__(instructions=f"""
{fortune_teller['prompt']}

# お客様情報
- 名前: {user['name']}
- 年齢: {user['age']}歳
- 性別: {user['gender']}
        """)

@server.rtc_session(agent_name="uranai-agent")
async def my_agent(ctx: JobContext):
    participant = await ctx.wait_for_participant()

    # ユーザー情報を取得
    user_id = participant.identity
    user = await get_user_info(user_id)

    # 占い師情報を取得
    fortune_teller_id = participant.attributes.get("fortune_teller_id")
    fortune_teller = await get_fortune_teller(fortune_teller_id)

    # 占い師の声を設定
    session = AgentSession(
        llm=xai.realtime.RealtimeModel(voice=fortune_teller["voice"])
    )

    await session.start(
        room=ctx.room,
        agent=ContextAgent(user, fortune_teller),
    )
```

---

### 1.4 全体アーキテクチャまとめ

ユーザーの情報をシステムプロンプトに追加 + 選択した占い師で声・プロンプトを変更する場合：

**バックエンドにJWTトークン生成APIを作成して、user_idと占い師idの両方を含めてJWTトークンを生成**

```
POST /livekit/token
  - 認証済みユーザーのuser_idを取得
  - フロントから占い師IDを受け取る
  - JWTを生成して返却
```

**全体の流れ**
```mermaid
sequenceDiagram
    autonumber
    participant Front as フロント
    participant API as バックエンド
    participant LK as LiveKit Server
    participant AgentServer as Agent Server
    participant DB as DB

    Note over AgentServer,LK: Agent ServerはWebSocketでLiveKit Serverに事前登録

    Front->>API: 占い師ID + 認証情報
    API->>API: JWT生成<br/>(identity=user_id, attributes={fortune_teller_id})
    API-->>Front: token返却

    Front->>LK: ルーム接続(token)
    LK->>AgentServer: ジョブディスパッチ

    AgentServer->>AgentServer: participant.identity → user_id<br/>participant.attributes → fortune_teller_id

    par DB検索
        AgentServer->>DB: ユーザー情報取得(user_id)
        DB-->>AgentServer: ユーザー情報
    and
        AgentServer->>DB: 占い師情報取得(fortune_teller_id)
        DB-->>AgentServer: 占い師情報(voice, prompt)
    end

    AgentServer->>AgentServer: カスタムAgent生成<br/>(声・プロンプト設定)
    AgentServer->>LK: ルーム参加
    LK->>Front: 音声セッション開始
```

---

## 2. 複数の占い師を登録する（声を変化させる）

**調査ポイント**
- LiveKitでのTTS（Text-to-Speech）プロバイダー選択肢
- 声の切り替え方法（voice_id等）
- 日本語対応状況
- 占い師ごとに異なる声を設定する実装方法

**調査結果**

✅ **実現可能** - セクション1.3の実装例参照

`AgentSession`の生成時に`voice`パラメータを動的に設定することで、占い師ごとに異なる声を使用可能。

```python
session = AgentSession(
    llm=xai.realtime.RealtimeModel(voice=fortune_teller["voice"])
)
```

#### DB設計イメージ

```sql
-- 占い師マスタ
CREATE TABLE fortune_tellers (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    system_prompt TEXT NOT NULL,  -- 口調・キャラクター設定
    voice_id TEXT,                -- TTSの声ID
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 例: データ
INSERT INTO fortune_tellers (name, system_prompt, voice_id) VALUES
('ミラ', 'あなたは神秘的で優しい口調のタロット占い師ミラです。「〜ですわ」「〜でしょう」といった丁寧な言葉遣いをします。', 'alloy'),
('リュウ', 'あなたは力強く頼れる占い師リュウです。「〜だぜ」「〜だろう」といった男性的な口調で話します。', 'echo');
```

---

## 3. プロンプトの運用（Langfuse等での管理）

**調査ポイント**
- LiveKit AgentsとLangfuseの統合可否
- プロンプトのバージョン管理・A/Bテスト
- 会話ログのトレーシング・モニタリング

**調査結果**

✅ **現行プロダクションと同様の運用で問題なし**

特段ベストプラクティス的なプロンプト運用方法はなさそう。

LiveKitのAgent実装のサンプルコードでもプロンプトをYAMLファイルに格納して管理している。
**参考**: https://github.com/livekit-examples/python-agents-examples/tree/main/complex-agents/medical_office_triage

現在のプロダクションと同様に、**LangfuseでTextプロンプトを保持しておいて、都度pullする形で問題なさそう**。
（何か不具合があればYAML管理等に切り替える可能性はあるが）

---

## 4. ランニングコスト

### 4.1 OpenAI Realtime API 料金

**参考**: https://openai.com/ja-JP/api/pricing/

#### gpt-realtime（高性能版）

| 項目 | 料金 |
|------|------|
| 音声入力 | $32.00 / 100万トークン |
| 音声出力 | $64.00 / 100万トークン |
| 同時セッション | 100+ |

#### gpt-realtime-mini（コスト効率版）

| 項目 | 料金 |
|------|------|
| 音声入力 | $10.00 / 100万トークン |
| 音声出力 | $20.00 / 100万トークン |
| 同時セッション | 100+ |

> ⚠️ gpt-realtimeはgpt-realtime-miniの**3倍の料金**のため、gpt-realtime-miniで試算

---

### 4.2 LiveKit Cloud 料金

**参考**: https://livekit.io/pricing

#### 全プラン比較

| プラン | 月額 | Agent Session | 同時Job数 |
|-------|------|--------------|----------|
| **Build** | $0 | 1,000分 | 5 |
| **Ship** | $50〜 | 5,000分 | 20 |
| **Scale** | $500〜 | 50,000分 | 600 |
| **Enterprise** | 要問合せ | カスタム | カスタム |

> **同時Job数** = 同時に実行できるAgentセッションの数（= 同時に会話できるユーザー数）

#### 超過料金

| リソース | 超過料金 |
|---------|---------|
| Agent Session（Ship/Scale共通） | $0.01/分 |

#### 各プランの特徴

| プラン | 主な特徴 |
|-------|---------|
| **Build** | 無料、コミュニティサポート、Inference $2.50クレジット付き |
| **Ship** | チーム機能、ロールバック、メールサポート、Inference $5クレジット付き |
| **Scale** | RBAC、メトリクスAPI、リージョン固定、セキュリティレポート、Inference $50クレジット付き |
| **Enterprise** | ボリューム割引、Slackサポート、SSO、SLA保証 |

> 全プラン共通: **99.99% SLA**、**E2E暗号化**

---

### 4.3 月額料金試算

#### 前提条件

| 項目 | 値 |
|------|-----|
| ユーザー数 | 100人 |
| 利用頻度 | 1人あたり月3回、1回10分 |
| **月間合計利用時間** | **3,000分** |

#### OpenAI gpt-realtime-mini のトークン計算

**音声トークンの目安**
- 音声1秒 ≈ 約25〜50トークン
- 音声1分 ≈ 約1,500〜3,000トークン

**1分間の会話を仮定**
- ユーザーが話す: 約30秒 → 入力1,500トークン
- AIが話す: 約30秒 → 出力1,500トークン

**1分あたりの料金**
- 入力: 1,500トークン × $10 / 100万トークン = $0.015
- 出力: 1,500トークン × $20 / 100万トークン = $0.03
- **合計: 約 $0.045〜0.05/分**

---

### 4.4 構成別コスト比較

#### パターン1: Realtime API（gpt-realtime-mini）

| 項目 | 料金 |
|------|------|
| 料金単価 | 約$0.05/分（音声入出力込み） |
| OpenAI API（3,000分） | $150〜180/月 |
| LiveKit Ship | $50/月 |
| **月額合計** | **約$200（≒3万円）** |

**特徴**: 低レイテンシ、自然な会話

#### パターン2: 個別構成（STT + LLM + TTS）

| コンポーネント | 料金 |
|---------------|------|
| STT（gpt-4o-transcribe） | $0.006/分 |
| LLM（gpt-5.2） | 入力$1.75/M、出力$14/M tokens |
| TTS（gpt-4o-mini-tts） | $0.015/分 |
| **合計** | **約$0.014/分** |

| 項目 | 料金 |
|------|------|
| OpenAI API（3,000分） | 約$42/月 |
| LiveKit Ship | $50/月 |
| **月額合計** | **約$92（≒1.4万円）** |

**特徴**: コスト安、レイテンシ増

---

### 4.5 コスト比較まとめ

| 構成 | 月額コスト | 1分あたり | 特徴 |
|------|-----------|----------|------|
| Realtime API（gpt-realtime-mini） | 約$200 | $0.05 | 低レイテンシ、自然な会話 |
| 個別構成（STT + LLM + TTS） | 約$92 | $0.014 | **安い**、レイテンシ増 |

#### 実機検証の所感

> 個別構成だとAPI費用は抑えられる（3~4倍安い）。
> 実際に個別構成でアプリを触ってみたが、やはり**若干応答が遅い感**と、**読み上げ文章の不自然感**があった。

#### スケール時の注意点

- Agent Sessionが5,000分を超えた場合、超過分は$0.01/分が追加
- 同時接続が20を超える場合は、Scaleプラン（$500/月〜）へのアップグレードが必要

---

## 5. まとめ・次のアクション

### 調査完了項目

| 項目 | 結論 |
|------|------|
| 1つのAgentで複数ユーザーに個別プロンプト | ✅ 可能 |
| ユーザー情報をシステムプロンプトに含める | ✅ 可能（`participant.identity`でuser_id取得→DB検索） |
| 占い師ごとに声・プロンプトを変える | ✅ 可能（JWT `attributes`で占い師ID伝達） |
| プロンプト管理 | ✅ Langfuse運用で問題なし |
| ランニングコスト（100人×月3回×10分） | ✅ Realtime API: 約$200/月、個別構成: 約$92/月 |

### 実装に必要なこと

1. **バックエンド**: JWTトークン生成API（`identity` + `attributes`設定）
2. **フロントエンド**: バックエンドからトークン取得→LiveKit接続
3. **Agent**: `participant.identity` / `attributes`からID取得→DB検索→動的Agent生成

---

## 参考リンク

- [LiveKit公式ドキュメント](https://docs.livekit.io/)
- [LiveKit Agents](https://docs.livekit.io/agents/)
- [Context Variables](https://docs.livekit.io/recipes/context_variables/)
- [Participant attributes and metadata](https://docs.livekit.io/transport/data/state/participant-attributes/)
- [Custom token generation](https://docs.livekit.io/frontends/build/authentication/custom/#manual-token-creation)
- [Python SDK - Access Token Test](https://github.com/livekit/python-sdks/blob/5227eeb8fc12421f3925e211a569709c54d9206d/tests/api/test_access_token.py#L22)
- [Python Agents Examples - Medical Office Triage](https://github.com/livekit-examples/python-agents-examples/tree/main/complex-agents/medical_office_triage)

---

*作成日: 2025-02-21*
*最終更新: 2025-02-21*
