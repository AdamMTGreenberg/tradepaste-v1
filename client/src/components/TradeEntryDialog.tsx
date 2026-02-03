import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

interface TradeEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateTrade: (trade: any) => void;
}

export default function TradeEntryDialog({
  open,
  onOpenChange,
  onCreateTrade,
}: TradeEntryDialogProps) {
  const { toast } = useToast();
  const [assetClass, setAssetClass] = useState<string>("equity");
  const [symbol, setSymbol] = useState("");
  const [action, setAction] = useState("BUY");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [orderType, setOrderType] = useState("LIMIT");
  const [verified, setVerified] = useState(false);

  // Options-specific fields
  const [optionType, setOptionType] = useState("CALL");
  const [strike, setStrike] = useState("");
  const [expiration, setExpiration] = useState("");

  const handleSubmit = () => {
    // Validate and normalize symbol
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (!normalizedSymbol || !/^[A-Z0-9]{1,6}$/.test(normalizedSymbol)) {
      toast({
        title: "Invalid Symbol",
        description: "Symbol must be 1-6 alphanumeric characters (e.g., AAPL, BTC)",
        variant: "destructive",
      });
      return;
    }

    // Parse and validate numeric inputs with precision limits
    const parsedQuantity = parseFloat(quantity);
    const parsedPrice = parseFloat(price);

    // Validate quantity based on asset class
    if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
      toast({
        title: "Invalid Quantity",
        description: "Quantity must be a positive number",
        variant: "destructive",
      });
      return;
    }

    // Check quantity precision based on asset class
    const quantityDecimalPlaces = (quantity.split('.')[1] || '').length;
    
    if (assetClass === "crypto") {
      if (quantityDecimalPlaces > 8) {
        toast({
          title: "Invalid Quantity",
          description: "Crypto quantity cannot exceed 8 decimal places",
          variant: "destructive",
        });
        return;
      }
    } else if (assetClass === "options") {
      if (parsedQuantity % 1 !== 0) {
        toast({
          title: "Invalid Quantity",
          description: "Options quantity must be a whole number of contracts",
          variant: "destructive",
        });
        return;
      }
    } else if (assetClass === "equity") {
      if (quantityDecimalPlaces > 8) {
        toast({
          title: "Invalid Quantity",
          description: "Equity quantity cannot exceed 8 decimal places",
          variant: "destructive",
        });
        return;
      }
    }

    // Validate price
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      toast({
        title: "Invalid Price",
        description: "Price must be a positive number",
        variant: "destructive",
      });
      return;
    }

    // Check price precision (max 4 decimal places per schema)
    const priceDecimalPlaces = (price.split('.')[1] || '').length;
    if (priceDecimalPlaces > 4) {
      toast({
        title: "Invalid Price",
        description: "Price cannot exceed 4 decimal places",
        variant: "destructive",
      });
      return;
    }

    // Normalize decimals to match schema precision
    const normalizedQuantity = assetClass === "options" 
      ? Math.floor(parsedQuantity).toString()
      : parsedQuantity.toFixed(Math.min(8, quantityDecimalPlaces));
    
    const normalizedPrice = parsedPrice.toFixed(Math.min(4, priceDecimalPlaces));

    let tradeData: any = {
      symbol: normalizedSymbol,
      assetClass,
      action,
      quantity: normalizedQuantity,
      price: normalizedPrice,
      orderType,
      status: "FILLED",
      verified,
    };

    if (assetClass === "options") {
      const parsedStrike = parseFloat(strike);
      
      // Validate strike price
      if (isNaN(parsedStrike) || parsedStrike <= 0) {
        toast({
          title: "Invalid Strike Price",
          description: "Strike price must be a positive number",
          variant: "destructive",
        });
        return;
      }

      // Validate strike precision (max 2 decimal places per schema)
      const strikeDecimalPlaces = (strike.split('.')[1] || '').length;
      if (strikeDecimalPlaces > 2) {
        toast({
          title: "Invalid Strike Price",
          description: "Strike price cannot exceed 2 decimal places",
          variant: "destructive",
        });
        return;
      }

      // Validate expiration format (YYMMDD)
      if (!/^\d{6}$/.test(expiration)) {
        toast({
          title: "Invalid Expiration",
          description: "Expiration must be in YYMMDD format (e.g., 250919)",
          variant: "destructive",
        });
        return;
      }

      // Format OSI symbol for options (strike price × 1000, padded to 8 digits)
      // OSI format: [SYMBOL padded to 6][YYMMDD][C/P][8-digit strike in pennies]
      const strikeInPennies = Math.round(parsedStrike * 1000);
      const paddedStrike = strikeInPennies.toString().padStart(8, "0");
      const paddedSymbol = normalizedSymbol.padEnd(6, " ");
      const osiSymbol = `${paddedSymbol}${expiration}${optionType[0]}${paddedStrike}`;
      
      tradeData = {
        ...tradeData,
        action: action === "BUY" ? "BTO" : "STC",
        osiSymbol,
        optionType,
        strike: parsedStrike.toFixed(2),
        expiration,
      };
    }

    onCreateTrade(tradeData);
    
    toast({
      title: "Trade Created",
      description: `Successfully created ${assetClass} trade for ${normalizedSymbol}`,
    });

    // Reset form
    setSymbol("");
    setQuantity("");
    setPrice("");
    setStrike("");
    setExpiration("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]" data-testid="dialog-create-trade">
        <DialogHeader>
          <DialogTitle>Create Trade Execution</DialogTitle>
          <DialogDescription>
            Manually enter a trade execution to share with followers
          </DialogDescription>
        </DialogHeader>

        <Tabs value={assetClass} onValueChange={setAssetClass} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="equity" data-testid="tab-equity">Equity</TabsTrigger>
            <TabsTrigger value="options" data-testid="tab-options">Options</TabsTrigger>
            <TabsTrigger value="crypto" data-testid="tab-crypto">Crypto</TabsTrigger>
          </TabsList>

          <TabsContent value="equity" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="symbol">Symbol</Label>
                <Input
                  id="symbol"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="AAPL"
                  data-testid="input-symbol"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="action">Action</Label>
                <Select value={action} onValueChange={setAction}>
                  <SelectTrigger data-testid="select-action">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUY">BUY</SelectItem>
                    <SelectItem value="SELL">SELL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="100"
                  data-testid="input-quantity"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Price</Label>
                <Input
                  id="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="150.00"
                  data-testid="input-price"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="orderType">Order Type</Label>
                <Select value={orderType} onValueChange={setOrderType}>
                  <SelectTrigger data-testid="select-order-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MARKET">MARKET</SelectItem>
                    <SelectItem value="LIMIT">LIMIT</SelectItem>
                    <SelectItem value="STOP">STOP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between pt-8">
                <Label htmlFor="verified">Verified</Label>
                <Switch
                  id="verified"
                  checked={verified}
                  onCheckedChange={setVerified}
                  data-testid="switch-verified"
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="options" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="symbol-opt">Symbol</Label>
                <Input
                  id="symbol-opt"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="AAPL"
                  data-testid="input-symbol-options"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="option-type">Type</Label>
                <Select value={optionType} onValueChange={setOptionType}>
                  <SelectTrigger data-testid="select-option-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CALL">CALL</SelectItem>
                    <SelectItem value="PUT">PUT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="strike">Strike Price</Label>
                <Input
                  id="strike"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={strike}
                  onChange={(e) => setStrike(e.target.value)}
                  placeholder="190.00"
                  data-testid="input-strike"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expiration">Expiration (YYMMDD)</Label>
                <Input
                  id="expiration"
                  type="text"
                  maxLength={6}
                  value={expiration}
                  onChange={(e) => setExpiration(e.target.value.replace(/\D/g, ""))}
                  placeholder="250919"
                  data-testid="input-expiration"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="action-opt">Action</Label>
                <Select value={action} onValueChange={setAction}>
                  <SelectTrigger data-testid="select-action-options">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUY">BTO (Buy to Open)</SelectItem>
                    <SelectItem value="SELL">STC (Sell to Close)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity-opt">Quantity (Contracts)</Label>
                <Input
                  id="quantity-opt"
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="2"
                  data-testid="input-quantity-options"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price-opt">Price (Per Contract)</Label>
                <Input
                  id="price-opt"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="3.25"
                  data-testid="input-price-options"
                />
              </div>
              <div className="flex items-center justify-between pt-8">
                <Label htmlFor="verified-opt">Verified</Label>
                <Switch
                  id="verified-opt"
                  checked={verified}
                  onCheckedChange={setVerified}
                  data-testid="switch-verified-options"
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="crypto" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="symbol-crypto">Symbol</Label>
                <Input
                  id="symbol-crypto"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="BTC"
                  data-testid="input-symbol-crypto"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="action-crypto">Action</Label>
                <Select value={action} onValueChange={setAction}>
                  <SelectTrigger data-testid="select-action-crypto">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUY">BUY</SelectItem>
                    <SelectItem value="SELL">SELL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity-crypto">Quantity</Label>
                <Input
                  id="quantity-crypto"
                  type="number"
                  min="0.00000001"
                  step="0.00000001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="1.5"
                  data-testid="input-quantity-crypto"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price-crypto">Price</Label>
                <Input
                  id="price-crypto"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="43250.50"
                  data-testid="input-price-crypto"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="orderType-crypto">Order Type</Label>
                <Select value={orderType} onValueChange={setOrderType}>
                  <SelectTrigger data-testid="select-order-type-crypto">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MARKET">MARKET</SelectItem>
                    <SelectItem value="LIMIT">LIMIT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between pt-8">
                <Label htmlFor="verified-crypto">Verified</Label>
                <Switch
                  id="verified-crypto"
                  checked={verified}
                  onCheckedChange={setVerified}
                  data-testid="switch-verified-crypto"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            data-testid="button-cancel-trade"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!symbol || !quantity || !price}
            data-testid="button-submit-trade"
          >
            Create Trade
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { TradeEntryDialog };
