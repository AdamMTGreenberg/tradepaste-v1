import BrokerConnectionCard from '../BrokerConnectionCard';

export default function BrokerConnectionCardExample() {
  return (
    <div className="p-6 max-w-2xl space-y-4">
      <BrokerConnectionCard
        brokerName="Tradier"
        status="connected"
        scopes={["trade", "read_account"]}
        lastSync="2 minutes ago"
        onConnect={() => console.log('Connect clicked')}
        onDisconnect={() => console.log('Disconnect clicked')}
      />
      <BrokerConnectionCard
        brokerName="Coinbase"
        status="disconnected"
        onConnect={() => console.log('Connect clicked')}
      />
    </div>
  );
}
