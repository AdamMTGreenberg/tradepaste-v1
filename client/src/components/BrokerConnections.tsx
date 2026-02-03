import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw, Trash2, Unplug } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface BrokerConnection {
  id: string;
  brokerName: string;
  status: string;
  testMode: boolean;
  environment: string;
  accountId: string | null;
  accountType: string | null;
  connectedAt: string | null;
  lastSync: string | null;
  syncEnabled: boolean;
  errorMessage: string | null;
  hasTokens: boolean;
}

interface AlpacaAccount {
  id: string;
  account_number: string;
  status: string;
  buying_power: string;
  cash: string;
  portfolio_value: string;
  equity: string;
  pattern_day_trader: boolean;
}

const BROKER_INFO: Record<string, { name: string; logo: string; color: string }> = {
  alpaca: { name: "Alpaca", logo: "🦙", color: "bg-yellow-500" },
  tradier: { name: "Tradier", logo: "📈", color: "bg-blue-500" },
  ibkr: { name: "Interactive Brokers", logo: "📊", color: "bg-red-500" },
  coinbase: { name: "Coinbase", logo: "🪙", color: "bg-blue-600" },
};

export default function BrokerConnections() {
  const { toast } = useToast();
  const [deleteConnectionId, setDeleteConnectionId] = useState<string | null>(null);

  const { data: connections = [], isLoading } = useQuery<BrokerConnection[]>({
    queryKey: ["/api/broker-connections"],
  });

  const alpacaPaperConnection = connections.find(
    (c) => c.brokerName === "alpaca" && c.environment === "paper"
  );

  const { data: alpacaAccount } = useQuery<AlpacaAccount>({
    queryKey: ["/api/alpaca/account", "paper"],
    enabled: !!alpacaPaperConnection && alpacaPaperConnection.status === "connected",
  });

  const toggleTestModeMutation = useMutation({
    mutationFn: async ({ id, testMode }: { id: string; testMode: boolean }) => {
      return apiRequest("PATCH", `/api/broker-connections/${id}/test-mode`, { testMode });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/broker-connections"] });
      toast({
        title: "Test Mode Updated",
        description: "Your trading mode preference has been saved",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update test mode",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/broker-connections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/broker-connections"] });
      setDeleteConnectionId(null);
      toast({
        title: "Disconnected",
        description: "Broker connection has been removed",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to disconnect broker",
        variant: "destructive",
      });
    },
  });

  const handleConnectAlpaca = async (environment: "paper" | "live") => {
    try {
      const response = await fetch(
        `/api/oauth/alpaca/authorize?environment=${environment}`,
        { credentials: "include" }
      );
      if (!response.ok) {
        throw new Error("Failed to initiate connection");
      }
      const data = await response.json();
      if (data.authUrl) {
        window.location.href = data.authUrl;
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to initiate connection",
        variant: "destructive",
      });
    }
  };

  const formatCurrency = (value: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(parseFloat(value));
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center text-muted-foreground">
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            Loading connections...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Broker Connections
          </CardTitle>
          <CardDescription>
            Connect your brokerage accounts to auto-sync trades and enable one-click execution
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {connections.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Unplug className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No brokers connected yet</p>
              <p className="text-sm mt-2">Connect a broker below to get started</p>
            </div>
          ) : (
            connections.map((connection) => {
              const broker = BROKER_INFO[connection.brokerName] || {
                name: connection.brokerName,
                logo: "🔗",
                color: "bg-gray-500",
              };

              return (
                <div
                  key={connection.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                  data-testid={`connection-${connection.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl ${broker.color}`}
                    >
                      {broker.logo}
                    </div>
                    <div>
                      <div className="font-medium flex items-center gap-2">
                        {broker.name}
                        {connection.environment === "paper" ? (
                          <Badge variant="secondary" className="text-xs" data-testid="badge-paper">
                            Paper Trading
                          </Badge>
                        ) : (
                          <Badge variant="default" className="text-xs bg-green-600" data-testid="badge-live">
                            Live
                          </Badge>
                        )}
                        {connection.status === "connected" ? (
                          <Badge variant="outline" className="text-xs text-green-600 border-green-600">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Connected
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-amber-600 border-amber-600">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            {connection.status}
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {connection.accountId && `Account: ${connection.accountId}`}
                        {connection.lastSync && ` • Last sync: ${new Date(connection.lastSync).toLocaleString()}`}
                      </div>
                      {connection.errorMessage && (
                        <div className="text-xs text-red-500 mt-1">{connection.errorMessage}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`testmode-${connection.id}`} className="text-sm">
                        Test Mode
                      </Label>
                      <Switch
                        id={`testmode-${connection.id}`}
                        checked={connection.testMode}
                        onCheckedChange={(checked) =>
                          toggleTestModeMutation.mutate({ id: connection.id, testMode: checked })
                        }
                        disabled={toggleTestModeMutation.isPending}
                        data-testid={`switch-testmode-${connection.id}`}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteConnectionId(connection.id)}
                      data-testid={`button-disconnect-${connection.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}

          {alpacaAccount && alpacaPaperConnection && (
            <div className="mt-4 p-4 rounded-lg bg-muted/50">
              <div className="text-sm font-medium mb-2">Alpaca Paper Account Summary</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Buying Power</div>
                  <div className="font-mono font-medium">{formatCurrency(alpacaAccount.buying_power)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Cash</div>
                  <div className="font-mono font-medium">{formatCurrency(alpacaAccount.cash)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Portfolio Value</div>
                  <div className="font-mono font-medium">{formatCurrency(alpacaAccount.portfolio_value)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Status</div>
                  <div className="font-medium capitalize">{alpacaAccount.status}</div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add Broker Connection</CardTitle>
          <CardDescription>
            Connect additional brokerage accounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border hover-elevate">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-500 flex items-center justify-center text-xl">
                  🦙
                </div>
                <div>
                  <div className="font-medium">Alpaca</div>
                  <div className="text-xs text-muted-foreground">Stocks, Options, Crypto</div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => handleConnectAlpaca("paper")}
                  data-testid="button-connect-alpaca-paper"
                >
                  Connect Paper
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => handleConnectAlpaca("live")}
                  data-testid="button-connect-alpaca-live"
                >
                  Connect Live
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-lg border opacity-50">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center text-xl">
                  📈
                </div>
                <div>
                  <div className="font-medium">Tradier</div>
                  <div className="text-xs text-muted-foreground">Stocks, Options</div>
                </div>
              </div>
              <Button variant="outline" size="sm" disabled className="w-full" data-testid="button-connect-tradier">
                Coming Soon
              </Button>
            </div>

            <div className="p-4 rounded-lg border opacity-50">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center text-xl">
                  📊
                </div>
                <div>
                  <div className="font-medium">Interactive Brokers</div>
                  <div className="text-xs text-muted-foreground">Stocks, Options, Futures, Forex</div>
                </div>
              </div>
              <Button variant="outline" size="sm" disabled className="w-full" data-testid="button-connect-ibkr">
                Coming Soon
              </Button>
            </div>

            <div className="p-4 rounded-lg border opacity-50">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-xl">
                  🪙
                </div>
                <div>
                  <div className="font-medium">Coinbase</div>
                  <div className="text-xs text-muted-foreground">Crypto</div>
                </div>
              </div>
              <Button variant="outline" size="sm" disabled className="w-full" data-testid="button-connect-coinbase">
                Coming Soon
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={!!deleteConnectionId} onOpenChange={() => setDeleteConnectionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Broker?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the broker connection and revoke access tokens. You can reconnect at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-disconnect">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConnectionId && disconnectMutation.mutate(deleteConnectionId)}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-disconnect"
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
