import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "wouter";
import { ArrowLeft, Plus, Copy, ExternalLink, Settings, Link2, Activity, Wallet } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import VenueConnections from "@/components/VenueConnections";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface ExecutableIntent {
  id: number;
  slug: string;
  venue: string;
  instrumentId: string;
  side: string;
  sizeType: string;
  sizeValue: string;
  priceType: string;
  priceValue: string | null;
  degenMode: boolean;
  createdAt: string;
}

const VENUE_DISPLAY: Record<string, { name: string; chain?: string; color: string }> = {
  jupiter: { name: "Jupiter", chain: "Solana", color: "bg-gradient-to-br from-orange-400 to-pink-500" },
  zerox: { name: "0x", chain: "Base", color: "bg-gradient-to-br from-blue-500 to-purple-600" },
  binance: { name: "Binance", color: "bg-yellow-500" },
  kraken: { name: "Kraken", color: "bg-purple-600" },
  coinbase: { name: "Coinbase", color: "bg-blue-600" },
};

export default function TraderDashboard() {
  const { toast } = useToast();
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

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

  const { data: intents = [], isLoading: intentsLoading } = useQuery<ExecutableIntent[]>({
    queryKey: ['/api/intents'],
    enabled: !!user,
  });

  const copyLink = (slug: string) => {
    const url = `${window.location.origin}/t/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    toast({
      title: "Link Copied",
      description: "Trade link copied to clipboard",
    });
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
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
            <h1 className="text-xl font-semibold">Dashboard</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/create-intent">
              <Button data-testid="button-create-intent">
                <Plus className="h-4 w-4 mr-2" />
                Create Trade Intent
              </Button>
            </Link>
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
                Sign in to create and manage your trade intents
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
                      <Link2 className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-semibold font-mono">{intents.length}</div>
                      <div className="text-sm text-muted-foreground">Trade Intents</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Activity className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-semibold font-mono">-</div>
                      <div className="text-sm text-muted-foreground">Executions</div>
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

            <Tabs defaultValue="intents" className="w-full">
              <TabsList>
                <TabsTrigger value="intents" data-testid="tab-intents">My Trade Intents</TabsTrigger>
                <TabsTrigger value="venues" data-testid="tab-venues">Venue Connections</TabsTrigger>
              </TabsList>

              <TabsContent value="intents" className="space-y-6 mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Your Trade Intents</CardTitle>
                    <CardDescription>
                      Share these links with followers. They'll execute with mandatory review.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {intentsLoading && (
                      <div className="text-center text-muted-foreground p-8">
                        Loading your intents...
                      </div>
                    )}
                    {!intentsLoading && intents.length === 0 && (
                      <div className="text-center py-12">
                        <Link2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                        <h3 className="text-lg font-medium mb-2">No trade intents yet</h3>
                        <p className="text-muted-foreground mb-4">
                          Create your first trade intent to share with followers
                        </p>
                        <Link href="/create-intent">
                          <Button data-testid="button-create-first-intent">
                            <Plus className="h-4 w-4 mr-2" />
                            Create Trade Intent
                          </Button>
                        </Link>
                      </div>
                    )}
                    {!intentsLoading && intents.length > 0 && (
                      <div className="space-y-4">
                        {intents.map((intent) => {
                          const venue = VENUE_DISPLAY[intent.venue] || { name: intent.venue, color: "bg-gray-500" };
                          return (
                            <div
                              key={intent.id}
                              className="p-4 rounded-lg border hover-elevate"
                              data-testid={`intent-${intent.id}`}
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
                                      {intent.instrumentId}
                                      <Badge
                                        variant={intent.side === "buy" ? "default" : "secondary"}
                                        className={`text-xs ${intent.side === "buy" ? "bg-green-600" : "bg-red-600"}`}
                                      >
                                        {intent.side.toUpperCase()}
                                      </Badge>
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                      {venue.name} {venue.chain && `(${venue.chain})`} • {intent.sizeValue} {intent.sizeType} • {intent.priceType}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="text-xs text-muted-foreground">
                                    {formatDate(intent.createdAt)}
                                  </div>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => copyLink(intent.slug)}
                                    data-testid={`button-copy-${intent.slug}`}
                                  >
                                    {copiedSlug === intent.slug ? (
                                      "Copied!"
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3 mr-1" />
                                        Copy Link
                                      </>
                                    )}
                                  </Button>
                                  <Link href={`/t/${intent.slug}`}>
                                    <Button variant="ghost" size="sm" data-testid={`button-view-${intent.slug}`}>
                                      <ExternalLink className="h-3 w-3" />
                                    </Button>
                                  </Link>
                                </div>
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
