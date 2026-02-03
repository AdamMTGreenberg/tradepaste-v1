import OrderHistoryTable from '../OrderHistoryTable';

export default function OrderHistoryTableExample() {
  const mockOrders = [
    {
      id: "1",
      timestamp: "2025-01-15 14:32",
      symbol: "AAPL",
      type: "Option",
      side: "buy" as const,
      quantity: "2",
      price: "3.40",
      status: "filled" as const,
      venue: "Tradier"
    },
    {
      id: "2",
      timestamp: "2025-01-15 13:15",
      symbol: "BTC-USD",
      type: "Spot",
      side: "sell" as const,
      quantity: "0.5",
      price: "42,150.00",
      status: "pending" as const,
      venue: "Coinbase"
    },
    {
      id: "3",
      timestamp: "2025-01-15 11:45",
      symbol: "TSLA",
      type: "Equity",
      side: "buy" as const,
      quantity: "100",
      price: "235.50",
      status: "partial" as const,
      venue: "IBKR"
    }
  ];

  return (
    <div className="p-6">
      <OrderHistoryTable 
        orders={mockOrders}
        onViewDetails={(id) => console.log('View details for order:', id)}
      />
    </div>
  );
}
