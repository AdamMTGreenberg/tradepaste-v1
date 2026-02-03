import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface SizingRulesFormProps {
  onSave?: (rules: any) => void;
}

export default function SizingRulesForm({ onSave }: SizingRulesFormProps) {
  const [sizingMode, setSizingMode] = useState<"fixed" | "percentage" | "notional">("percentage");
  const [fixedQuantity, setFixedQuantity] = useState("1");
  const [percentageValue, setPercentageValue] = useState([2]);
  const [notionalValue, setNotionalValue] = useState("1000");
  const [perTradeMax, setPerTradeMax] = useState("2500");
  const [dailyMax, setDailyMax] = useState("7500");
  const [maxSlippage, setMaxSlippage] = useState([0.5]);
  const [timeToLive, setTimeToLive] = useState("45");
  const [optionsLevel, setOptionsLevel] = useState("level2");
  const [symbolFilter, setSymbolFilter] = useState("AAPL, SPY");
  const [autoFollow, setAutoFollow] = useState(false);

  const handleSave = () => {
    const rules = {
      sizingMode,
      fixedQuantity,
      percentageValue: percentageValue[0],
      notionalValue,
      perTradeMax,
      dailyMax,
      maxSlippage: maxSlippage[0],
      timeToLive,
      optionsLevel,
      symbolFilter,
      autoFollow
    };
    console.log('Saving rules:', rules);
    onSave?.(rules);
  };

  const handleTest = () => {
    console.log('Testing rules on next trade');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Copy Rules Configuration</CardTitle>
        <CardDescription>
          Set your default sizing and risk parameters for copying trades
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <Label htmlFor="sizing-mode">Sizing Mode</Label>
          <Select value={sizingMode} onValueChange={(value: any) => setSizingMode(value)}>
            <SelectTrigger id="sizing-mode" data-testid="select-sizing-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed">Fixed Quantity</SelectItem>
              <SelectItem value="percentage">% of Portfolio</SelectItem>
              <SelectItem value="notional">$ Notional</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {sizingMode === "fixed" && (
          <div className="space-y-3">
            <Label htmlFor="fixed-quantity">Fixed Quantity</Label>
            <Input
              id="fixed-quantity"
              type="number"
              value={fixedQuantity}
              onChange={(e) => setFixedQuantity(e.target.value)}
              placeholder="Enter quantity"
              data-testid="input-fixed-quantity"
            />
          </div>
        )}

        {sizingMode === "percentage" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Portfolio Percentage</Label>
              <span className="text-sm font-mono tabular-nums text-muted-foreground">
                {percentageValue[0]}%
              </span>
            </div>
            <Slider
              value={percentageValue}
              onValueChange={setPercentageValue}
              max={10}
              step={0.5}
              data-testid="slider-percentage"
            />
          </div>
        )}

        {sizingMode === "notional" && (
          <div className="space-y-3">
            <Label htmlFor="notional-value">Dollar Notional</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="notional-value"
                type="number"
                value={notionalValue}
                onChange={(e) => setNotionalValue(e.target.value)}
                className="pl-7"
                data-testid="input-notional"
              />
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Max Slippage</Label>
            <span className="text-sm font-mono tabular-nums text-muted-foreground">
              {maxSlippage[0]}%
            </span>
          </div>
          <Slider
            value={maxSlippage}
            onValueChange={setMaxSlippage}
            max={5}
            step={0.1}
            data-testid="slider-slippage"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <Label htmlFor="per-trade-max">Per-Trade Max</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="per-trade-max"
                type="number"
                value={perTradeMax}
                onChange={(e) => setPerTradeMax(e.target.value)}
                className="pl-7"
                data-testid="input-per-trade-max"
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label htmlFor="daily-max">Daily Max</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="daily-max"
                type="number"
                value={dailyMax}
                onChange={(e) => setDailyMax(e.target.value)}
                className="pl-7"
                data-testid="input-daily-max"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Slippage</Label>
              <span className="text-sm font-mono tabular-nums text-muted-foreground">
                {maxSlippage[0]}%
              </span>
            </div>
            <Slider
              value={maxSlippage}
              onValueChange={setMaxSlippage}
              max={5}
              step={0.1}
              data-testid="slider-slippage"
            />
          </div>

          <div className="space-y-3">
            <Label htmlFor="ttl">TTL (seconds)</Label>
            <Input
              id="ttl"
              type="number"
              value={timeToLive}
              onChange={(e) => setTimeToLive(e.target.value)}
              data-testid="input-ttl"
            />
          </div>
        </div>

        <div className="space-y-3">
          <Label htmlFor="options-level">Options Level</Label>
          <Select value={optionsLevel} onValueChange={setOptionsLevel}>
            <SelectTrigger id="options-level" data-testid="select-options-level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="level1">Level 1 (Covered Calls)</SelectItem>
              <SelectItem value="level2">Level 2 (No Naked)</SelectItem>
              <SelectItem value="level3">Level 3 (Spreads)</SelectItem>
              <SelectItem value="level4">Level 4 (Naked)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          <Label htmlFor="symbol-filter">Symbol Filters (Allowlist)</Label>
          <Textarea
            id="symbol-filter"
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            placeholder="Enter comma-separated symbols (e.g., AAPL, SPY, TSLA)"
            className="text-sm font-mono"
            rows={2}
            data-testid="input-symbol-filter"
          />
          <p className="text-xs text-muted-foreground">
            Only trades for these symbols will be copied
          </p>
        </div>

        <div className="p-4 rounded-lg border bg-accent/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="auto-execute" className="text-base font-semibold">Auto-Execute Trades</Label>
              <p className="text-sm text-muted-foreground">
                Automatically execute trades without manual confirmation when you receive them
              </p>
            </div>
            <Switch
              id="auto-execute"
              checked={autoFollow}
              onCheckedChange={setAutoFollow}
              data-testid="switch-auto-execute"
            />
          </div>
          {autoFollow && (
            <div className="text-xs text-amber-600 flex items-center gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Warning: Trades will be executed automatically based on your copy rules</span>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Button 
            onClick={handleSave} 
            className="flex-1"
            data-testid="button-save-rules"
          >
            Save Rules
          </Button>
          <Button 
            onClick={handleTest} 
            variant="outline"
            className="flex-1"
            data-testid="button-test-rules"
          >
            Test on Next Trade
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
