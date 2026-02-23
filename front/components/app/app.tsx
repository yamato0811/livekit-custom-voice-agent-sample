'use client';

import { useMemo, useState } from 'react';
import { TokenSource } from 'livekit-client';
import { useSession } from '@livekit/components-react';
import { WarningIcon } from '@phosphor-icons/react/dist/ssr';
import type { AppConfig } from '@/app-config';
import { AgentSessionProvider } from '@/components/agents-ui/agent-session-provider';
import { StartAudioButton } from '@/components/agents-ui/start-audio-button';
import { ViewController } from '@/components/app/view-controller';
import { Toaster } from '@/components/ui/sonner';
import { useAgentErrors } from '@/hooks/useAgentErrors';
import { useDebugMode } from '@/hooks/useDebug';

const IN_DEVELOPMENT = process.env.NODE_ENV !== 'production';

// ユーザー・占い師データ（モック用）
export const USERS = [
  { id: 'user_001', name: '田中太郎' },
  { id: 'user_002', name: '鈴木花子' },
  { id: 'user_003', name: '佐藤健一' },
];

export const FORTUNE_TELLERS = [
  { id: 'teller_001', name: '月影れいな' },
  { id: 'teller_002', name: '炎龍マスター' },
  { id: 'teller_003', name: '星詠みソフィア' },
  { id: 'teller_004', name: '風水師リュウ' },
];

function AppSetup() {
  useDebugMode({ enabled: IN_DEVELOPMENT });
  useAgentErrors();

  return null;
}

interface AppProps {
  appConfig: AppConfig;
}

export function App({ appConfig }: AppProps) {
  const [selectedUserId, setSelectedUserId] = useState(USERS[0].id);
  const [selectedFortuneTellerId, setSelectedFortuneTellerId] = useState(FORTUNE_TELLERS[0].id);

  const tokenSource = useMemo(() => {
    return TokenSource.custom(async () => {
      const res = await fetch('/api/connection-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: selectedUserId,
          fortune_teller_id: selectedFortuneTellerId,
        }),
      });
      const data = await res.json();
      return {
        participantToken: data.participantToken,
        serverUrl: data.serverUrl,
      };
    });
  }, [selectedUserId, selectedFortuneTellerId]);

  const session = useSession(
    tokenSource,
    appConfig.agentName ? { agentName: appConfig.agentName } : undefined
  );

  return (
    <AgentSessionProvider session={session}>
      <AppSetup />
      <main className="grid h-svh grid-cols-1 place-content-center">
        <ViewController
          appConfig={appConfig}
          selectedUserId={selectedUserId}
          selectedFortuneTellerId={selectedFortuneTellerId}
          onUserChange={setSelectedUserId}
          onFortuneTellerChange={setSelectedFortuneTellerId}
        />
      </main>
      <StartAudioButton label="Start Audio" />
      <Toaster
        icons={{
          warning: <WarningIcon weight="bold" />,
        }}
        position="top-center"
        className="toaster group"
        style={
          {
            '--normal-bg': 'var(--popover)',
            '--normal-text': 'var(--popover-foreground)',
            '--normal-border': 'var(--border)',
          } as React.CSSProperties
        }
      />
    </AgentSessionProvider>
  );
}
