import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, TrendingUp, TrendingDown, AlertTriangle, Wallet } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { ExecutableIntent } from "@shared/schema";

function formatVenue(venue: string): string {
  const venues: Record<string, string> = {
    binance: 'Binance',
    kraken: 'Kraken',
    coinbase: 'Coinbase',
    jupiter: 'Jupiter (Solana)',
    zerox: '0x (Base)',
  };
  return venues[venue.toLowerCase()] || venue;
}

function formatChain(chainFamily?: string | null): string {
  if (!chainFamily) return '';
  const chains: Record<string, string> = {
    solana: 'Solana',
    evm: 'Base (EVM)',
  };
  return chains[chainFamily.toLowerCase()] || chainFamily;
}

export default function TradeLink() {
  const { slug } = useParams<{ slug: string }>();

  const { data: intent, isLoading, error } = useQuery<ExecutableIntent>({
    queryKey: ['/api/t', slug],
    queryFn: async () => {
      const res = await fetch(`/api/t/${slug}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to load trade');
      }
      return res.json();
    },
    enabled: !!slug,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading trade...</p>
        </div>
      </div>
    );
  }

  if (error || !intent) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <Link href="/">
              <span className="text-xl font-bold text-primary cursor-pointer" data-testid="link-home">TradePaste</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="container mx-auto px-4 py-16">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6 text-center">
              <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Trade Not Found</h2>
              <p className="text-muted-foreground mb-6">
                This trade link may have expired or doesn't exist.
              </p>
              <Link href="/">
                <Button data-testid="button-go-home">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Go Home
                </Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const isBuy = intent.side.toLowerCase() === 'buy';
  const isDex = ['jupiter', 'zerox'].includes(intent.venue.toLowerCase());

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/">
            <span className="text-xl font-bold text-primary cursor-pointer" data-testid="link-home-header">TradePaste</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-xl">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="flex items-center gap-2">
                {isBuy ? (
                  <TrendingUp className="h-5 w-5 text-green-500" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-red-500" />
                )}
                <span data-testid="text-instrument">{intent.instrumentId}</span>
              </CardTitle>
              <Badge 
                variant={isBuy ? "default" : "destructive"}
                data-testid="badge-side"
              >
                {intent.side.toUpperCase()}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Venue</p>
                <p className="font-medium" data-testid="text-venue">{formatVenue(intent.venue)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Intent Type</p>
                <p className="font-medium capitalize" data-testid="text-intent-type">{intent.intentType}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Size</p>
                <p className="font-medium" data-testid="text-size">
                  {intent.sizeType === 'notional' ? '$' : ''}{intent.sizeValue}
                  {intent.sizeType === 'units' ? ' units' : ''}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Price</p>
                <p className="font-medium capitalize" data-testid="text-price">
                  {intent.priceType === 'market' ? 'Market' : `$${intent.priceValue}`}
                </p>
              </div>
            </div>

            {isDex && intent.chainFamily && (
              <div>
                <p className="text-sm text-muted-foreground">Chain</p>
                <p className="font-medium" data-testid="text-chain">{formatChain(intent.chainFamily)}</p>
              </div>
            )}

            {intent.notes && (
              <div>
                <p className="text-sm text-muted-foreground">Creator Notes</p>
                <p className="text-sm bg-muted p-3 rounded-md" data-testid="text-notes">{intent.notes}</p>
              </div>
            )}

            {intent.degenMode && (
              <div className="flex items-center gap-2 p-3 bg-yellow-500/10 rounded-md">
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
                <span className="text-sm text-yellow-600 dark:text-yellow-400">Degen Mode Enabled</span>
              </div>
            )}

            <div className="p-3 bg-muted rounded-md text-sm text-muted-foreground">
              <p>This is a shared trade intent. Review carefully before executing.</p>
              <p className="mt-1">Execution requires you to connect your {isDex ? 'wallet' : 'exchange account'}.</p>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3">
            <Link href={`/review/${intent.slug}`} className="w-full">
              <Button className="w-full" size="lg" data-testid="button-execute-trade">
                <Wallet className="mr-2 h-4 w-4" />
                {isDex ? 'Connect Wallet & Review' : 'Connect Exchange & Review'}
              </Button>
            </Link>
            <p className="text-xs text-center text-muted-foreground">
              Disclosures v{intent.disclosuresVersion} • Not financial advice • Trade at your own risk
            </p>
          </CardFooter>
        </Card>

        <div className="mt-4 text-center">
          <Link href="/">
            <span className="text-sm text-muted-foreground hover:text-foreground cursor-pointer">
              <ArrowLeft className="inline h-4 w-4 mr-1" />
              Back to TradePaste
            </span>
          </Link>
        </div>
      </main>
    </div>
  );
}
