import { Card } from '../components/Card';
import { VoiceConsole } from '../components/VoiceConsole';
import { ActivityFeed } from '../components/ActivityFeed';

export function Home() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      <Card className="bg-surface">
        <VoiceConsole />
      </Card>
      <Card className="bg-surface">
        <ActivityFeed />
      </Card>
    </div>
  );
}