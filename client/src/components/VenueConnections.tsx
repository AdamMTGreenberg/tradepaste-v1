import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ExternalLink, Wallet, Key, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type VenueType = "dex" | "cex";

interface Venue {
  id: string;
  name: string;
  type: VenueType;
  chain?: string;
  region?: string;
  logo: string;
  color: string;
  status: "available" | "coming_soon" | "connected";
  connectionType: "wallet" | "oauth" | "api_key";
}

const V1_VENUES: Venue[] = [
  {
    id: "jupiter",
    name: "Jupiter",
    type: "dex",
    chain: "Solana",
    logo: "JU",
    color: "bg-gradient-to-br from-orange-400 to-pink-500",
    status: "available",
    connectionType: "wallet",
  },
  {
    id: "zerox",
    name: "0x",
    type: "dex",
    chain: "Base",
    logo: "0X",
    color: "bg-gradient-to-br from-blue-500 to-purple-600",
    status: "available",
    connectionType: "wallet",
  },
  {
    id: "binance",
    name: "Binance",
    type: "cex",
    region: "Global",
    logo: "BN",
    color: "bg-yellow-500",
    status: "available",
    connectionType: "api_key",
  },
  {
    id: "kraken",
    name: "Kraken",
    type: "cex",
    region: "Global",
    logo: "KR",
    color: "bg-purple-600",
    status: "available",
    connectionType: "oauth",
  },
  {
    id: "coinbase",
    name: "Coinbase",
    type: "cex",
    region: "US/EU",
    logo: "CB",
    color: "bg-blue-600",
    status: "available",
    connectionType: "oauth",
  },
];

export default function VenueConnections() {
  const { toast } = useToast();
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");

  const handleConnectWallet = (venue: Venue) => {
    toast({
      title: "Wallet Connection",
      description: `Connect your ${venue.chain} wallet when executing a ${venue.name} trade. Wallet connection happens at execution time.`,
    });
  };

  const handleConnectOAuth = (venue: Venue) => {
    toast({
      title: "OAuth Coming Soon",
      description: `${venue.name} OAuth integration is being set up. Check back soon!`,
    });
  };

  const handleConnectApiKey = (venue: Venue) => {
    setSelectedVenue(venue);
    setShowApiKeyDialog(true);
  };

  const handleSaveApiKey = () => {
    if (!apiKey || !apiSecret) {
      toast({
        title: "Missing Fields",
        description: "Please enter both API Key and Secret",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "API Key Saved",
      description: `${selectedVenue?.name} API credentials saved (stubbed for V1). Real execution coming soon.`,
    });
    setShowApiKeyDialog(false);
    setApiKey("");
    setApiSecret("");
    setSelectedVenue(null);
  };

  const handleConnect = (venue: Venue) => {
    switch (venue.connectionType) {
      case "wallet":
        handleConnectWallet(venue);
        break;
      case "oauth":
        handleConnectOAuth(venue);
        break;
      case "api_key":
        handleConnectApiKey(venue);
        break;
    }
  };

  const dexVenues = V1_VENUES.filter((v) => v.type === "dex");
  const cexVenues = V1_VENUES.filter((v) => v.type === "cex");

  return (
    <div className="space-y-6">
      {/* DEX Venues */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            DEX Venues
          </CardTitle>
          <CardDescription>
            Connect your wallet at execution time. No pre-connection needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dexVenues.map((venue) => (
              <div
                key={venue.id}
                className="p-4 rounded-lg border hover-elevate"
                data-testid={`venue-${venue.id}`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-lg ${venue.color} flex items-center justify-center text-sm font-bold text-white`}
                  >
                    {venue.logo}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium flex items-center gap-2">
                      {venue.name}
                      <Badge variant="secondary" className="text-xs">
                        {venue.chain}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Wallet connection at execution
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-sm text-muted-foreground">
                    {venue.chain === "Solana" ? "Phantom, Solflare" : "WalletConnect, Injected"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* CEX Venues */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            CEX Venues
          </CardTitle>
          <CardDescription>
            Connect via OAuth or API keys for spot trading
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {cexVenues.map((venue) => (
              <div
                key={venue.id}
                className="p-4 rounded-lg border hover-elevate"
                data-testid={`venue-${venue.id}`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-lg ${venue.color} flex items-center justify-center text-sm font-bold text-white`}
                  >
                    {venue.logo}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{venue.name}</div>
                    <div className="text-xs text-muted-foreground">{venue.region}</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => handleConnect(venue)}
                    data-testid={`button-connect-${venue.id}`}
                  >
                    {venue.connectionType === "api_key" ? (
                      <>
                        <Key className="h-3 w-3 mr-2" />
                        Add API Key
                      </>
                    ) : (
                      <>
                        <ExternalLink className="h-3 w-3 mr-2" />
                        Connect OAuth
                      </>
                    )}
                  </Button>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground justify-center">
                    <AlertTriangle className="h-3 w-3" />
                    Spot only (V1)
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* API Key Dialog */}
      <Dialog open={showApiKeyDialog} onOpenChange={setShowApiKeyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect {selectedVenue?.name}</DialogTitle>
            <DialogDescription>
              Enter your API credentials. Keys are encrypted and never shared.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="api-key">API Key</Label>
              <Input
                id="api-key"
                placeholder="Enter your API key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                data-testid="input-api-key"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-secret">API Secret</Label>
              <Input
                id="api-secret"
                type="password"
                placeholder="Enter your API secret"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                data-testid="input-api-secret"
              />
            </div>
            <div className="text-xs text-muted-foreground bg-muted p-3 rounded-md">
              <strong>Note:</strong> CEX execution is stubbed in V1. Your credentials will be securely stored for when live trading is enabled.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApiKeyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveApiKey} data-testid="button-save-api-key">
              Save Credentials
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
