import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, CheckCircle2, AlertCircle } from "lucide-react";

interface OrderHistoryItem {
  id: string;
  timestamp: string;
  symbol: string;
  type: string;
  side: "buy" | "sell";
  quantity: string;
  price: string;
  status: "pending" | "filled" | "partial" | "canceled" | "failed";
  venue?: string;
  verified?: boolean;
}

interface OrderHistoryTableProps {
  orders: OrderHistoryItem[];
  onViewDetails?: (orderId: string) => void;
}

export default function OrderHistoryTable({ orders, onViewDetails }: OrderHistoryTableProps) {
  const getSideColor = (side: string) => {
    return side.toLowerCase().includes("buy") ? "text-green-600 dark:text-green-500" : "text-red-600 dark:text-red-500";
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "filled":
        return "default";
      case "pending":
        return "secondary";
      case "partial":
        return "secondary";
      case "failed":
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[180px]">Timestamp</TableHead>
            <TableHead>Symbol</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Side</TableHead>
            <TableHead className="text-right">Quantity</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Verified</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id} className="h-12" data-testid={`row-order-${order.id}`}>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {order.timestamp}
              </TableCell>
              <TableCell className="font-semibold">{order.symbol}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{order.type}</TableCell>
              <TableCell>
                <span className={`font-medium ${getSideColor(order.side)}`}>
                  {order.side.toUpperCase()}
                </span>
              </TableCell>
              <TableCell className="text-right font-mono tabular-nums">
                {order.quantity}
              </TableCell>
              <TableCell className="text-right font-mono tabular-nums">
                ${order.price}
              </TableCell>
              <TableCell>
                <Badge variant={getStatusVariant(order.status)} className="text-xs">
                  {order.status}
                </Badge>
              </TableCell>
              <TableCell>
                {order.verified !== undefined && (
                  order.verified ? (
                    <Badge variant="secondary" className="text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Yes
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      No
                    </Badge>
                  )
                )}
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onViewDetails?.(order.id)}
                  data-testid={`button-view-${order.id}`}
                >
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
