import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "wouter";
import { ArrowLeft, Settings, ExternalLink, Wallet, Activity, Clock } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import VenueConnections from "@/components/VenueConnections";
import { useQuery } from "@tanstack/react-query";

interface ExecutionEvent {
  id: number;
  intentId: number;
  eventType: string;
  venue: string;
  instrumentId: string;
  side: string;
  txHash: string | null;
  errorCode: string | null;
  createdAt: string;
}

const VENUE_DISPLAY: Record<string, { name: string; chain?: string; color: string }> = {
  jupiter: { name: "Jupiter", chain: "Solana", color: "bg-gradient-to-br from-orange-400 to-pink-500" },
  zerox: { name: "0x", chain: "Base", color: "bg-gradient-to-br from-blue-500 to-purple-600" },
  binance: { name: "Binance", color: "bg-yellow-500" },
  kraken: { name: "Kraken", color: "bg-purple-600" },
  coinbase: { name: "Coinbase", color: "bg-blue-600" },
};

export default function FollowerDashboard() {
  const { data: user } = useQuery<{ id: string; email: string } | null>({
    queryKey: ['/api/auth/user'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/auth/user', { credentials: 'include' });
        if (res.status === 401) return null;
        if (!res.ok) return null;
        return res.json();
      } catch {
        return null;
      }
    },
  });

  const { data: events = [], isLoading: eventsLoading } = useQuery<ExecutionEvent[]>({
    queryKey: ['/api/execution-events'],
    enabled: !!user,
  });

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const getExplorerLink = (venue: string, txHash: string) => {
    if (venue === "jupiter") {
      return `https://solscan.io/tx/${txHash}`;
    } else if (venue === "zerox") {
      return `https://basescan.org/tx/${txHash}`;
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-xl font-semibold">Follower Dashboard</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings">
              <Button variant="ghost" size="icon" data-testid="button-settings">
                <Settings className="h-5 w-5" />
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
        {!user && (
          <Card>
            <CardContent className="p-8 text-center">
              <h2 className="text-xl font-semibold mb-2">Welcome to TradePaste</h2>
              <p className="text-muted-foreground mb-4">
                Sign in to view your execution history and configure settings
              </p>
              <Link href="/auth">
                <Button data-testid="button-sign-in">Sign In</Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {user && (
          <>
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Activity className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-semibold font-mono">
                        {events.filter(e => e.eventType === "execution_success").length}
                      </div>
                      <div className="text-sm text-muted-foreground">Successful Executions</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Clock className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-semibold font-mono">
                        {events.filter(e => e.eventType === "link_open").length}
                      </div>
                      <div className="text-sm text-muted-foreground">Links Opened</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Wallet className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-semibold font-mono">5</div>
                      <div className="text-sm text-muted-foreground">Venues Available</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="activity" className="w-full">
              <TabsList>
                <TabsTrigger value="activity" data-testid="tab-activity">Execution History</TabsTrigger>
                <TabsTrigger value="venues" data-testid="tab-venues">Venue Connections</TabsTrigger>
              </TabsList>

              <TabsContent value="activity" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Executions</CardTitle>
                    <CardDescription>
                      Your trade execution history from shared links
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {eventsLoading && (
                      <div className="text-center text-muted-foreground p-8">
                        Loading execution history...
                      </div>
                    )}
                    {!eventsLoading && events.length === 0 && (
                      <div className="text-center py-12">
                        <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                        <h3 className="text-lg font-medium mb-2">No executions yet</h3>
                        <p className="text-muted-foreground">
                          When you execute trades from shared links, they'll appear here
                        </p>
                      </div>
                    )}
                    {!eventsLoading && events.length > 0 && (
                      <div className="space-y-3">
                        {events
                          .filter(e => ["execution_success", "execution_failure"].includes(e.eventType))
                          .map((event) => {
                            const venue = VENUE_DISPLAY[event.venue] || { name: event.venue, color: "bg-gray-500" };
                            const isSuccess = event.eventType === "execution_success";
                            const explorerLink = event.txHash ? getExplorerLink(event.venue, event.txHash) : null;

                            return (
                              <div
                                key={event.id}
                                className="p-4 rounded-lg border"
                                data-testid={`event-${event.id}`}
                              >
                                <div className="flex items-center justify-between gap-4 flex-wrap">
                                  <div className="flex items-center gap-4">
                                    <div
                                      className={`w-10 h-10 rounded-lg ${venue.color} flex items-center justify-center text-sm font-bold text-white`}
                                    >
                                      {venue.name.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                      <div className="font-medium flex items-center gap-2">
                                        {event.instrumentId || "Unknown"}
                                        <span
                                          className={`text-xs px-2 py-0.5 rounded ${
                                            isSuccess
                                              ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                                              : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                                          }`}
                                        >
                                          {isSuccess ? "Success" : "Failed"}
                                        </span>
                                      </div>
                                      <div className="text-sm text-muted-foreground">
                                        {venue.name} • {event.side?.toUpperCase() || "Trade"} • {formatDate(event.createdAt)}
                                      </div>
                                      {event.errorCode && (
                                        <div className="text-xs text-red-500 mt-1">
                                          Error: {event.errorCode}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {explorerLink && (
                                    <a
                                      href={explorerLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <Button variant="outline" size="sm" data-testid={`button-explorer-${event.id}`}>
                                        <ExternalLink className="h-3 w-3 mr-1" />
                                        View on Explorer
                                      </Button>
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="venues" className="mt-6">
                <VenueConnections />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </div>
  );
}
