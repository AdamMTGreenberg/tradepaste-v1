import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { ArrowLeft, CheckCircle2, User } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import TradeOrderCard from "@/components/TradeOrderCard";
import RiskWarningBanner from "@/components/RiskWarningBanner";

export default function TradeLinkLanding() {
  const [quantity, setQuantity] = useState("2");
  const [slippage, setSlippage] = useState("0.5");
  const [timeInForce, setTimeInForce] = useState("DAY");
  const [ttl, setTtl] = useState("30");
  
  // TODO: In production, fetch trade data from API:
  // const { data: tradeLink } = useQuery({ 
  //   queryKey: ['/api/trade-links', linkId],
  //   // Returns: { verified: boolean, linkText: string, executionId: string, ... }
  // });
  // const isVerifiedTrade = tradeLink?.verified ?? false;
  
  // Mock data for demonstration - shows both verified and unverified states
  const isVerifiedTrade = true;

  const handlePreview = () => {
    console.log('Preview order:', { quantity, slippage, timeInForce, ttl });
  };

  const handlePlace = () => {
    console.log('Place order:', { quantity, slippage, timeInForce, ttl });
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-xl font-semibold">Trade Link</h1>
          </div>
          <ThemeToggle />
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-12 space-y-8">
        {/* Trader Info */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-lg">@deltafox</span>
                    <Badge variant="secondary" className="text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">Professional Options Trader</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" data-testid="button-follow">
                  Follow
                </Button>
                <Button variant="outline" size="sm" data-testid="button-message">
                  Message
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Risk Warning */}
        <RiskWarningBanner
          type="warning"
          message="Options trading involves significant risk and is not suitable for all investors."
          expandedMessage="Options are complex financial instruments that can result in substantial losses. Please ensure you understand the risks before proceeding. This platform provides tools for trade relay, not financial advice. You are solely responsible for your trading decisions."
        />

        {/* Trade Details and Order Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Trade Details - Enhanced Layout */}
          <Card>
            <CardHeader>
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-2xl">COPY THIS TRADE</CardTitle>
                  {isVerifiedTrade && (
                    <Badge variant="secondary" className="text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Verified Trade
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="outline" className="text-xs">
                    Underlying: AAPL
                  </Badge>
                  <Badge variant="outline" className="text-xs uppercase">
                    Options
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Legs: 1
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Leg Information */}
              <div className="space-y-3">
                <div className="text-sm font-semibold text-muted-foreground">Leg 1</div>
                <div className="p-4 rounded-lg bg-muted/50 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="font-mono text-sm">AAPL 250919C00190000</div>
                    <Badge variant="secondary" className="text-xs">CALL</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Quantity</div>
                      <div className="font-medium">To be determined</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Price</div>
                      <div className="font-medium font-mono">Limit ≤ $3.40</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Greeks Snapshot */}
              <div className="p-4 rounded-lg bg-accent/30 space-y-3">
                <div className="text-sm font-semibold text-muted-foreground">Greeks (Snapshot)</div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Δ Delta</div>
                    <div className="text-lg font-semibold font-mono">0.42</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Θ Theta</div>
                    <div className="text-lg font-semibold font-mono">-0.03</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">IV</div>
                    <div className="text-lg font-semibold font-mono">28%</div>
                  </div>
                </div>
              </div>

              {/* Estimated Cost */}
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Est. Cost per Contract</span>
                  <span className="text-xl font-semibold font-mono">$340 (×100)</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Order Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Your Order Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity (Contracts)</Label>
                  <Input
                    id="quantity"
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    data-testid="input-quantity"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="slippage">Max Slippage (%)</Label>
                  <Input
                    id="slippage"
                    type="number"
                    step="0.1"
                    value={slippage}
                    onChange={(e) => setSlippage(e.target.value)}
                    data-testid="input-slippage"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tif">Time in Force</Label>
                  <Select value={timeInForce} onValueChange={setTimeInForce}>
                    <SelectTrigger id="tif" data-testid="select-tif">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DAY">Day</SelectItem>
                      <SelectItem value="GTC">Good Till Canceled</SelectItem>
                      <SelectItem value="IOC">Immediate or Cancel</SelectItem>
                      <SelectItem value="FOK">Fill or Kill</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ttl">Time to Live (seconds)</Label>
                  <Input
                    id="ttl"
                    type="number"
                    value={ttl}
                    onChange={(e) => setTtl(e.target.value)}
                    data-testid="input-ttl"
                  />
                </div>

                <div className="pt-4 border-t space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Estimated Cost</span>
                    <span className="font-semibold font-mono tabular-nums">
                      ${(parseFloat(quantity) * 340).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <Button 
                    variant="outline"
                    onClick={() => console.log('Connect broker')}
                    data-testid="button-connect-broker"
                  >
                    Connect Broker
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={handlePreview}
                    data-testid="button-preview"
                  >
                    Preview Order
                  </Button>
                  <Button 
                    onClick={handlePlace}
                    data-testid="button-place-order"
                  >
                    Place Order
                  </Button>
                </div>

                <p className="text-xs text-center text-muted-foreground pt-2">
                  No broker connected? <Link href="/follower" className="text-primary hover:underline">Connect a broker</Link>
                </p>
              </CardContent>
            </Card>
        </div>
      </div>
    </div>
  );
}
