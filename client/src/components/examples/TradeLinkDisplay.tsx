import TradeLinkDisplay from '../TradeLinkDisplay';

export default function TradeLinkDisplayExample() {
  return (
    <div className="p-6 max-w-2xl">
      <TradeLinkDisplay
        url="https://traderelay.app/tx/ABC123XYZ"
        expiresAt="in 23h 45m"
        shareCount={12}
        followerCount={8}
      />
    </div>
  );
}
