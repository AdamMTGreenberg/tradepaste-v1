import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ArrowLeft, Settings, Zap, Shield, DollarSign, Globe, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ThemeToggle from "@/components/ThemeToggle";

interface VenueSizing {
  sizeType: 'notional' | 'units';
  sizeValue: number;
}

interface UserPreferences {
  id: string;
  userId: string;
  degenMode: boolean;
  degenModeUnlockedAt: string | null;
  defaultSlippageTolerance: number | null;
  defaultSizingVenue: Record<string, VenueSizing> | null;
  preferredCurrency: string | null;
  region: string | null;
  createdAt: string;
  updatedAt: string;
}

const VENUES = [
  { id: 'binance', name: 'Binance', type: 'CEX' },
  { id: 'kraken', name: 'Kraken', type: 'CEX' },
  { id: 'coinbase', name: 'Coinbase', type: 'CEX' },
  { id: 'jupiter', name: 'Jupiter', type: 'DEX (Solana)' },
  { id: 'zerox', name: '0x', type: 'DEX (Base)' },
];

export default function SettingsPage() {
  const { toast } = useToast();
  const [degenMode, setDegenMode] = useState(false);
  const [slippage, setSlippage] = useState(1);
  const [currency, setCurrency] = useState("USD");
  const [region, setRegion] = useState("US");
  const [showDegenWarning, setShowDegenWarning] = useState(false);
  const [venueSizing, setVenueSizing] = useState<Record<string, VenueSizing>>({});

  const { data: prefs, isLoading, error } = useQuery<UserPreferences>({
    queryKey: ['/api/preferences'],
  });

  useEffect(() => {
    if (prefs) {
      setDegenMode(prefs.degenMode);
      setSlippage(prefs.defaultSlippageTolerance || 1);
      setCurrency(prefs.preferredCurrency || "USD");
      setRegion(prefs.region || "US");
      if (prefs.defaultSizingVenue) {
        setVenueSizing(prefs.defaultSizingVenue);
      }
    }
  }, [prefs]);

  const updatePrefsMutation = useMutation({
    mutationFn: async (updates: Partial<UserPreferences>) => {
      return apiRequest('PATCH', '/api/preferences', updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/preferences'] });
      toast({
        title: "Settings Saved",
        description: "Your preferences have been updated",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    },
  });

  const handleDegenModeToggle = (enabled: boolean) => {
    if (enabled && !degenMode) {
      setShowDegenWarning(true);
    } else {
      setDegenMode(enabled);
      updatePrefsMutation.mutate({ degenMode: enabled });
    }
  };

  const confirmDegenMode = () => {
    setDegenMode(true);
    setShowDegenWarning(false);
    updatePrefsMutation.mutate({ degenMode: true });
  };

  const handleSlippageChange = (value: number[]) => {
    setSlippage(value[0]);
  };

  const saveSlippage = () => {
    updatePrefsMutation.mutate({ defaultSlippageTolerance: slippage });
  };

  const handleRegionChange = (value: string) => {
    setRegion(value);
    updatePrefsMutation.mutate({ region: value });
  };

  const updateVenueSizing = (venueId: string, field: 'sizeType' | 'sizeValue', value: string | number) => {
    const current = venueSizing[venueId] || { sizeType: 'notional', sizeValue: 100 };
    const updated = { ...current, [field]: value };
    const newSizing = { ...venueSizing, [venueId]: updated };
    setVenueSizing(newSizing);
    updatePrefsMutation.mutate({ defaultSizingVenue: newSizing } as any);
  };

  const getVenueSizing = (venueId: string): VenueSizing => {
    return venueSizing[venueId] || { sizeType: 'notional', sizeValue: 100 };
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6">
            <div className="text-center">
              <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h2 className="text-lg font-semibold mb-2">Authentication Required</h2>
              <p className="text-muted-foreground mb-4">
                Please log in to access your settings.
              </p>
              <Link href="/auth">
                <Button data-testid="button-login">Log In</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto flex items-center justify-between py-4 px-4">
          <div className="flex items-center gap-4">
            <Link href="/trader">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              <h1 className="text-xl font-bold">Settings</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="container mx-auto py-8 px-4 max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-orange-500" />
              <CardTitle>Degen Mode</CardTitle>
            </div>
            <CardDescription>
              Reduces friction and warnings during trade execution. 
              The mandatory review screen is NEVER bypassed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="degen-mode" className="text-base font-medium">
                  Enable Degen Mode
                </Label>
                <p className="text-sm text-muted-foreground">
                  Fewer warnings, faster execution experience
                </p>
              </div>
              <Switch
                id="degen-mode"
                checked={degenMode}
                onCheckedChange={handleDegenModeToggle}
                data-testid="switch-degen-mode"
              />
            </div>

            {degenMode && (
              <div className="flex items-center gap-2 p-3 bg-orange-500/10 rounded-lg border border-orange-500/20">
                <CheckCircle2 className="h-4 w-4 text-orange-500" />
                <span className="text-sm text-orange-700 dark:text-orange-400">
                  Degen Mode is active
                  {prefs?.degenModeUnlockedAt && (
                    <span className="text-muted-foreground ml-1">
                      (since {new Date(prefs.degenModeUnlockedAt).toLocaleDateString()})
                    </span>
                  )}
                </span>
              </div>
            )}

            <Alert className="bg-muted border-muted">
              <Shield className="h-4 w-4" />
              <AlertTitle>Safety Guarantee</AlertTitle>
              <AlertDescription className="text-xs">
                Even with Degen Mode enabled, you will ALWAYS see the review screen 
                and must acknowledge each trade before execution. This is a core 
                platform invariant that cannot be bypassed.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-500" />
              <CardTitle>Default Trade Settings</CardTitle>
            </div>
            <CardDescription>
              Set your default preferences for trade execution
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">Default Slippage Tolerance</Label>
                <Badge variant="outline">{slippage}%</Badge>
              </div>
              <Slider
                value={[slippage]}
                onValueChange={handleSlippageChange}
                onValueCommit={saveSlippage}
                min={0.1}
                max={5}
                step={0.1}
                className="w-full"
                data-testid="slider-slippage"
              />
              <p className="text-xs text-muted-foreground">
                Higher slippage tolerance increases execution likelihood but may result in worse prices
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-purple-500" />
              <CardTitle>Default Sizing Per Venue</CardTitle>
            </div>
            <CardDescription>
              Set your default trade size for each venue. You can always adjust at review time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {VENUES.map((venue) => {
              const sizing = getVenueSizing(venue.id);
              return (
                <div key={venue.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-muted rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{venue.name}</p>
                    <p className="text-xs text-muted-foreground">{venue.type}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select 
                      value={sizing.sizeType} 
                      onValueChange={(v) => updateVenueSizing(venue.id, 'sizeType', v)}
                    >
                      <SelectTrigger className="w-[100px]" data-testid={`select-sizetype-${venue.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="notional">USD</SelectItem>
                        <SelectItem value="units">Units</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      value={sizing.sizeValue}
                      onChange={(e) => updateVenueSizing(venue.id, 'sizeValue', parseFloat(e.target.value) || 0)}
                      className="w-[100px]"
                      placeholder="Amount"
                      data-testid={`input-sizevalue-${venue.id}`}
                    />
                  </div>
                </div>
              );
            })}
            <Alert className="bg-muted border-muted">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                These are default values only. You can always edit the size on the review screen 
                before executing any trade.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-blue-500" />
              <CardTitle>Region Settings</CardTitle>
            </div>
            <CardDescription>
              Your region affects available trading venues and products
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="region">Your Region</Label>
              <Select value={region} onValueChange={handleRegionChange}>
                <SelectTrigger id="region" data-testid="select-region">
                  <SelectValue placeholder="Select region" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="US">United States</SelectItem>
                  <SelectItem value="EU">European Union</SelectItem>
                  <SelectItem value="UK">United Kingdom</SelectItem>
                  <SelectItem value="ASIA">Asia Pacific</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {region === "US" && (
              <Alert variant="destructive" className="bg-destructive/5 border-destructive/20">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>US Region Restrictions</AlertTitle>
                <AlertDescription className="text-xs">
                  Perpetual contracts (perps) on Binance are not available for US users. 
                  Spot trading remains available.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </main>

      {showDegenWarning && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-orange-500">
                <AlertTriangle className="h-5 w-5" />
                Enable Degen Mode?
              </CardTitle>
              <CardDescription>
                This will reduce warnings and friction during trade execution.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm">
                <p className="font-medium">What changes:</p>
                <ul className="list-disc list-inside text-muted-foreground space-y-1">
                  <li>Risk warnings will be minimized</li>
                  <li>Confirmation dialogs will be simplified</li>
                  <li>Faster execution flow</li>
                </ul>
              </div>
              <Alert className="bg-muted border-muted">
                <Shield className="h-4 w-4" />
                <AlertTitle>What stays the same</AlertTitle>
                <AlertDescription className="text-xs">
                  The mandatory review screen will ALWAYS appear. You must acknowledge 
                  each trade before execution. This is a safety guarantee.
                </AlertDescription>
              </Alert>
            </CardContent>
            <CardFooter className="flex gap-3">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowDegenWarning(false)}
                data-testid="button-cancel-degen"
              >
                Cancel
              </Button>
              <Button 
                className="flex-1 bg-orange-500 hover:bg-orange-600"
                onClick={confirmDegenMode}
                data-testid="button-confirm-degen"
              >
                Enable Degen Mode
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  );
}
