import { FORTUNE_TELLERS, USERS } from '@/components/app/app';
import { Button } from '@/components/ui/button';

interface WelcomeViewProps {
  startButtonText: string;
  onStartCall: () => void;
  selectedUserId: string;
  selectedFortuneTellerId: string;
  onUserChange: (userId: string) => void;
  onFortuneTellerChange: (fortuneTellerId: string) => void;
}

const FORTUNE_TELLER_SETTINGS: Record<
  string,
  {
    style: string;
    voice: string;
  }
> = {
  teller_001: { style: '神秘的で上品な敬語（例: 「〜ですわ」）', voice: 'shimmer' },
  teller_002: { style: '情熱的で力強い口調（例: 「〜だぜ」）', voice: 'echo' },
  teller_003: { style: '知的で穏やかな敬語（例: 「〜でしょう」）', voice: 'coral' },
  teller_004: { style: '老師のような口調（例: 「〜じゃ」「〜のう」）', voice: 'ash' },
};

export const WelcomeView = ({
  startButtonText,
  onStartCall,
  selectedUserId,
  selectedFortuneTellerId,
  onUserChange,
  onFortuneTellerChange,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  const selectedFortuneTeller = FORTUNE_TELLERS.find(
    (teller) => teller.id === selectedFortuneTellerId
  );
  const selectedSetting =
    FORTUNE_TELLER_SETTINGS[selectedFortuneTellerId] ?? FORTUNE_TELLER_SETTINGS.teller_001;

  return (
    <div ref={ref}>
      <section className="bg-background mx-auto flex w-full max-w-2xl flex-col items-center justify-center px-6 py-10">
        <h1 className="text-foreground mb-8 text-4xl font-bold tracking-tight">占い師と話そう</h1>

        <div className="bg-card border-border mb-6 w-full rounded-2xl border p-5 shadow-sm">
          <div className="mb-4">
            <label className="text-muted-foreground mb-1 block text-left text-sm">ユーザー</label>
            <select
              value={selectedUserId}
              onChange={(e) => onUserChange(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-md border px-3 py-2 text-lg"
            >
              {USERS.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-muted-foreground mb-1 block text-left text-sm">占い師</label>
            <select
              value={selectedFortuneTellerId}
              onChange={(e) => onFortuneTellerChange(e.target.value)}
              className="border-border bg-background text-foreground w-full rounded-md border px-3 py-2 text-lg"
            >
              {FORTUNE_TELLERS.map((teller) => (
                <option key={teller.id} value={teller.id}>
                  {teller.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-card border-border text-muted-foreground mb-8 w-full rounded-2xl border p-5 text-left">
          <p className="text-foreground mb-3 text-sm font-semibold">このデモの動作</p>
          <p className="mb-2 text-sm leading-relaxed">
            ユーザーを変更すると、占い師が参照するユーザー情報（名前・年齢・性別・生年月日・星座）が切り替わります。
          </p>
          <p className="mb-4 text-sm leading-relaxed">
            占い師を変更すると、システムプロンプトと音声が切り替わります。
          </p>

          <div className="bg-muted/50 rounded-lg p-3 text-sm">
            <p className="text-foreground mb-2 font-semibold">現在の占い師設定</p>
            <p className="mb-1">{selectedFortuneTeller?.name ?? '月影れいな'}</p>
            <p className="mb-1">{selectedSetting.style}</p>
            <p>
              voice: <span className="font-mono">{selectedSetting.voice}</span>
            </p>
          </div>
        </div>

        <Button
          size="lg"
          onClick={onStartCall}
          className="mt-1 w-full max-w-md rounded-full font-mono text-sm font-bold tracking-wider uppercase"
        >
          {startButtonText}
        </Button>
      </section>
    </div>
  );
};
