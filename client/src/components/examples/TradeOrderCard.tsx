import TradeOrderCard from '../TradeOrderCard';

export default function TradeOrderCardExample() {
  return (
    <div className="p-6 max-w-2xl">
      <TradeOrderCard
        symbol="AAPL"
        assetClass="option"
        action="buy_to_open"
        orderType="Limit"
        size={{ type: "contracts", value: "2" }}
        limitPrice="3.40"
        legs={[
          {
            osi: "AAPL 250919C00190000",
            side: "buy",
            ratio: 1,
            multiplier: 100
          }
        ]}
        greeks={{
          delta: 0.42,
          theta: -0.03,
          iv: 28
        }}
        estimatedCost="340"
        onCopy={() => console.log('Copy trade clicked')}
      />
    </div>
  );
}
