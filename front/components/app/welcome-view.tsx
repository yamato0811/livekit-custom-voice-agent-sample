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

export const WelcomeView = ({
  startButtonText,
  onStartCall,
  selectedUserId,
  selectedFortuneTellerId,
  onUserChange,
  onFortuneTellerChange,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  return (
    <div ref={ref}>
      <section className="bg-background flex flex-col items-center justify-center text-center">
        <h1 className="text-foreground mb-6 text-2xl font-bold">占い師と話そう</h1>

        {/* ユーザー選択 */}
        <div className="mb-4 w-64">
          <label className="text-muted-foreground mb-1 block text-sm">ユーザー</label>
          <select
            value={selectedUserId}
            onChange={(e) => onUserChange(e.target.value)}
            className="border-border bg-background text-foreground w-full rounded-md border px-3 py-2"
          >
            {USERS.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </div>

        {/* 占い師選択 */}
        <div className="mb-6 w-64">
          <label className="text-muted-foreground mb-1 block text-sm">占い師</label>
          <select
            value={selectedFortuneTellerId}
            onChange={(e) => onFortuneTellerChange(e.target.value)}
            className="border-border bg-background text-foreground w-full rounded-md border px-3 py-2"
          >
            {FORTUNE_TELLERS.map((teller) => (
              <option key={teller.id} value={teller.id}>
                {teller.name}
              </option>
            ))}
          </select>
        </div>

        <Button
          size="lg"
          onClick={onStartCall}
          className="mt-2 w-64 rounded-full font-mono text-xs font-bold tracking-wider uppercase"
        >
          {startButtonText}
        </Button>
      </section>
    </div>
  );
};
