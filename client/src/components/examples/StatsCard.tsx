import StatsCard from '../StatsCard';
import { Users, Link2, Activity } from 'lucide-react';

export default function StatsCardExample() {
  return (
    <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
      <StatsCard
        label="Total Followers"
        value="1,247"
        trend={{ value: 12, direction: "up" }}
        icon={<Users className="h-5 w-5" />}
      />
      <StatsCard
        label="Trade Links"
        value="328"
        trend={{ value: 8, direction: "up" }}
        icon={<Link2 className="h-5 w-5" />}
      />
      <StatsCard
        label="Executions"
        value="2,891"
        trend={{ value: 3, direction: "down" }}
        icon={<Activity className="h-5 w-5" />}
      />
    </div>
  );
}
