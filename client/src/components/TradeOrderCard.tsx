import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, ArrowDownRight, TrendingUp } from "lucide-react";

interface OrderLeg {
  osi: string;
  side: "buy" | "sell";
  ratio: number;
  multiplier: number;
}

interface TradeOrderCardProps {
  symbol: string;
  assetClass: "equity" | "option" | "crypto";
  action: string;
  orderType: string;
  size: {
    type: string;
    value: string;
  };
  limitPrice?: string;
  legs?: OrderLeg[];
  greeks?: {
    delta: number;
    theta: number;
    iv: number;
  };
  estimatedCost?: string;
  status?: "pending" | "filled" | "partial" | "canceled" | "failed";
  onCopy?: () => void;
}

export default function TradeOrderCard({
  symbol,
  assetClass,
  action,
  orderType,
  size,
  limitPrice,
  legs,
  greeks,
  estimatedCost,
  status,
  onCopy
}: TradeOrderCardProps) {
  const isBuy = action.toLowerCase().includes("buy");
  
  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-2xl font-semibold tracking-tight">{symbol}</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant={isBuy ? "default" : "secondary"} className="text-sm">
            {isBuy ? <ArrowUpRight className="h-3 w-3 mr-1" /> : <ArrowDownRight className="h-3 w-3 mr-1" />}
            {action.toUpperCase()}
          </Badge>
          <Badge variant="outline" className="text-xs uppercase">
            {assetClass}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Order Type</div>
            <div className="font-medium">{orderType}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Size</div>
            <div className="font-medium font-mono tabular-nums">
              {size.value} {size.type}
            </div>
          </div>
        </div>

        {limitPrice && (
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Limit Price</div>
            <div className="text-lg font-medium font-mono tabular-nums">${limitPrice}</div>
          </div>
        )}

        {legs && legs.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Options Legs</div>
            {legs.map((leg, idx) => (
              <div key={idx} className="p-3 rounded-md bg-muted/50 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs">{leg.osi}</span>
                  <Badge variant="outline" className="text-xs">
                    {leg.side.toUpperCase()}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  Ratio: {leg.ratio} × Multiplier: {leg.multiplier}
                </div>
              </div>
            ))}
          </div>
        )}

        {greeks && (
          <div className="p-3 rounded-md bg-accent/30 space-y-2">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Greeks Snapshot</div>
            <div className="grid grid-cols-3 gap-4 text-sm font-mono tabular-nums">
              <div>
                <div className="text-xs text-muted-foreground">Δ Delta</div>
                <div className="font-semibold">{greeks.delta}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Θ Theta</div>
                <div className="font-semibold">{greeks.theta}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">IV</div>
                <div className="font-semibold">{greeks.iv}%</div>
              </div>
            </div>
          </div>
        )}

        {estimatedCost && (
          <div className="pt-2 border-t">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Estimated Cost</span>
              <span className="text-xl font-semibold font-mono tabular-nums">${estimatedCost}</span>
            </div>
          </div>
        )}

        {status && (
          <div className="flex items-center gap-2">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Status</div>
            <Badge 
              variant={
                status === "filled" ? "default" :
                status === "pending" ? "secondary" :
                status === "partial" ? "secondary" :
                status === "failed" ? "destructive" :
                "outline"
              }
              className="text-xs"
            >
              {status}
            </Badge>
          </div>
        )}

        {onCopy && (
          <Button 
            onClick={onCopy} 
            className="w-full h-12 text-base font-semibold"
            data-testid="button-copy-trade"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            Copy This Trade
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
