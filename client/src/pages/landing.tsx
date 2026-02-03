import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { ArrowRight, Zap, Shield, Globe, TrendingUp, Link2, Users, Wallet } from "lucide-react";
import heroImage from "@assets/generated_images/Hero_network_visualization_f5627973.png";
import ThemeToggle from "@/components/ThemeToggle";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b bg-background/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-6 w-6 text-primary" />
            <span className="font-semibold text-xl tracking-tight" style={{ fontFamily: 'var(--font-brand)' }}>TradePaste</span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Link href="/auth">
              <Button variant="ghost" data-testid="link-login">
                Log In
              </Button>
            </Link>
            <Link href="/create-intent">
              <Button data-testid="link-create">
                Create Trade
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img 
            src={heroImage} 
            alt="Network visualization" 
            className="w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/80 to-background"></div>
        </div>
        
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="text-center space-y-8 max-w-4xl mx-auto">
            <Badge variant="secondary" className="text-sm px-4 py-1">
              Crypto-First Trade Execution
            </Badge>
            <h1 className="text-5xl md:text-6xl font-semibold tracking-tight">
              Share Executable<br />Crypto Trades
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Create trade intents, share execution links, and let followers execute with mandatory review. 
              DEX swaps on Solana and Base. CEX spot on Binance, Kraken, and Coinbase.
            </p>
            <div className="flex items-center justify-center gap-4 flex-wrap">
              <Link href="/create-intent">
                <Button size="lg" className="h-14 px-8 text-base font-semibold" data-testid="button-get-started">
                  Create Trade Intent
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              <Link href="/auth">
                <Button size="lg" variant="outline" className="h-14 px-8 text-base" data-testid="button-sign-up">
                  Sign Up Free
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-semibold mb-4">How It Works</h2>
            <p className="text-lg text-muted-foreground">Three simple steps to share and execute crypto trades</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card>
              <CardContent className="p-8 space-y-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">1. Create Intent</h3>
                <p className="text-muted-foreground">
                  Build a structured trade intent with venue, pair, size, and side. No free-text parsing needed.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-8 space-y-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Link2 className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">2. Share Link</h3>
                <p className="text-muted-foreground">
                  Get a shareable /t/ link. Paste it anywhere—Discord, Twitter, Telegram, or your group.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-8 space-y-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">3. Execute with Review</h3>
                <p className="text-muted-foreground">
                  Followers click the link, connect wallet or exchange, review details, then execute. Always with review.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-semibold mb-4">Built for Crypto Traders</h2>
            <p className="text-lg text-muted-foreground">Professional-grade features for seamless trade sharing</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Wallet className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">DEX Execution</h3>
                  <p className="text-muted-foreground">
                    Swap on Solana via Jupiter or on Base via 0x. Connect Phantom, Solflare, or WalletConnect.
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Globe className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">CEX Spot Trading</h3>
                  <p className="text-muted-foreground">
                    Execute spot orders on Binance, Kraken, and Coinbase. Connect via OAuth or API keys.
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Shield className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">Mandatory Review</h3>
                  <p className="text-muted-foreground">
                    Every execution requires review. Adjust size and slippage. Degen mode reduces warnings but never bypasses review.
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">Error Recovery</h3>
                  <p className="text-muted-foreground">
                    Clear error messages with actionable hints. Automatic slippage adjustment on failures. Retry when ready.
                  </p>
                </div>
              </div>
            </div>

            <Card className="p-8 bg-muted/30">
              <div className="space-y-4">
                <h3 className="text-xl font-semibold">Supported Venues</h3>
                <div className="space-y-3">
                  <div className="text-sm font-medium text-muted-foreground mb-2">DEX (Real Execution)</div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { name: "Jupiter", chain: "Solana" },
                      { name: "0x", chain: "Base" }
                    ].map((venue) => (
                      <div key={venue.name} className="flex items-center gap-2 p-3 rounded-md bg-background">
                        <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
                          {venue.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <span className="text-sm font-medium block">{venue.name}</span>
                          <span className="text-xs text-muted-foreground">{venue.chain}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-sm font-medium text-muted-foreground mb-2 mt-4">CEX (Spot)</div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { name: "Binance", note: "Global" },
                      { name: "Kraken", note: "Global" },
                      { name: "Coinbase", note: "US/EU" }
                    ].map((venue) => (
                      <div key={venue.name} className="flex items-center gap-2 p-3 rounded-md bg-background">
                        <div className="h-8 w-8 rounded bg-muted flex items-center justify-center text-xs font-semibold">
                          {venue.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <span className="text-sm font-medium block">{venue.name}</span>
                          <span className="text-xs text-muted-foreground">{venue.note}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-8">
          <h2 className="text-4xl font-semibold">Ready to Share Your First Trade?</h2>
          <p className="text-xl text-muted-foreground">
            Create an executable trade intent in seconds. Share it anywhere. Let followers execute with their own wallets.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link href="/create-intent">
              <Button size="lg" className="h-14 px-8 text-base font-semibold" data-testid="button-cta-create">
                Create Trade Intent
              </Button>
            </Link>
            <Link href="/auth">
              <Button size="lg" variant="outline" className="h-14 px-8 text-base" data-testid="button-cta-signup">
                Sign Up Free
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12 bg-muted/20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" />
                <span className="font-semibold" style={{ fontFamily: 'var(--font-brand)' }}>TradePaste</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Executable crypto trade intents for modern traders.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/create-intent" className="hover:text-foreground">Create Trade</Link></li>
                <li><Link href="/settings" className="hover:text-foreground">Settings</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Venues</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Jupiter (Solana)</li>
                <li>0x (Base)</li>
                <li>Binance, Kraken, Coinbase</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground">Terms of Service</a></li>
                <li><a href="#" className="hover:text-foreground">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-foreground">Risk Disclosures</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t pt-8 text-sm text-muted-foreground text-center">
            <p className="mb-2">
              <strong>Important:</strong> TradePaste provides tools for trade intent sharing, not financial advice. 
              Trading crypto involves substantial risk of loss. You are solely responsible for your trading decisions.
            </p>
            <p>© 2025 TradePaste. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
