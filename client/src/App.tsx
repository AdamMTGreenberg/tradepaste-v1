import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SolanaWalletProvider } from "@/components/solana-wallet-provider";
import { EvmWalletProvider } from "@/components/evm-wallet-provider";
import Landing from "@/pages/landing";
import TraderDashboard from "@/pages/trader-dashboard";
import FollowerDashboard from "@/pages/follower-dashboard";
import TradeLinkLanding from "@/pages/trade-link-landing";
import TradeLink from "@/pages/trade-link";
import ReviewTrade from "@/pages/review-trade";
import CreateIntent from "@/pages/create-intent";
import AuthPage from "@/pages/auth";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/trader" component={TraderDashboard} />
      <Route path="/follower" component={FollowerDashboard} />
      <Route path="/trade/demo" component={TradeLinkLanding} />
      <Route path="/t/:slug" component={TradeLink} />
      <Route path="/t/:slug/review" component={ReviewTrade} />
      <Route path="/review/:slug" component={ReviewTrade} />
      <Route path="/create" component={CreateIntent} />
      <Route path="/create-intent" component={CreateIntent} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SolanaWalletProvider>
        <EvmWalletProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </EvmWalletProvider>
      </SolanaWalletProvider>
    </QueryClientProvider>
  );
}

export default App;
