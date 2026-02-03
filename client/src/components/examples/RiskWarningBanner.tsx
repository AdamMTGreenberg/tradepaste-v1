import RiskWarningBanner from '../RiskWarningBanner';

export default function RiskWarningBannerExample() {
  return (
    <div className="p-6 space-y-4 max-w-2xl">
      <RiskWarningBanner
        type="warning"
        message="Options trading involves significant risk and is not suitable for all investors."
        expandedMessage="Options are complex financial instruments that can result in substantial losses. Please ensure you understand the risks before proceeding. This platform provides tools for trade relay, not financial advice. You are solely responsible for your trading decisions."
      />
      <RiskWarningBanner
        type="info"
        message="This trade link will expire in 24 hours. Shared links are public and can be viewed by anyone with the URL."
      />
    </div>
  );
}
