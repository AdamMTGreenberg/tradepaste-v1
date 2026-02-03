import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  ArrowLeft, 
  ArrowRight, 
  AlertCircle, 
  AlertTriangle, 
  CheckCircle2, 
  TrendingUp, 
  TrendingDown,
  Wallet,
  ExternalLink,
  Loader2,
  RefreshCw
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import { useAccount, useConnect, useDisconnect, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { parseUnits } from 'viem';

interface ExecutableIntent {
  id: string;
  slug: string;
  creatorId: string;
  venue: string;
  intentType: string;
  instrumentId: string;
  side: string;
  sizeType: string;
  sizeValue: string;
  priceType: string;
  priceValue?: string | null;
  degenMode: boolean;
  chainFamily?: string | null;
  chainId?: string | null;
  notes?: string | null;
  disclosuresVersion: string;
  status: string;
  createdAt: string;
}

interface ExecutionResult {
  success: boolean;
  eventId?: string;
  txHash?: string;
  venueOrderId?: string;
  explorerUrl?: string;
  errorMessage?: string;
  errorCode?: string;
  stub?: boolean;
}

// Error codes for categorized recovery guidance
const ERROR_RECOVERY_HINTS: Record<string, { title: string; hint: string; retryable: boolean; adjustSlippage?: boolean }> = {
  'REGION_BLOCKED': {
    title: 'Region Restricted',
    hint: 'This trade type is not available in your region. Spot trades may still be available.',
    retryable: false,
  },
  'SLIPPAGE_EXCEEDED': {
    title: 'Slippage Too High',
    hint: 'The price moved more than your slippage tolerance. Try increasing slippage or wait for less volatility.',
    retryable: true,
    adjustSlippage: true,
  },
  'INSUFFICIENT_BALANCE': {
    title: 'Insufficient Balance',
    hint: 'You don\'t have enough funds to complete this trade. Add more funds to your wallet or reduce the trade size.',
    retryable: true,
  },
  'WALLET_REJECTED': {
    title: 'Transaction Rejected',
    hint: 'You rejected the transaction in your wallet. Click retry to try again.',
    retryable: true,
  },
  'NETWORK_ERROR': {
    title: 'Network Error',
    hint: 'There was a network issue. Please check your connection and try again.',
    retryable: true,
  },
  'QUOTE_EXPIRED': {
    title: 'Quote Expired',
    hint: 'The price quote has expired. A new quote will be fetched when you retry.',
    retryable: true,
  },
  'VENUE_UNAVAILABLE': {
    title: 'Venue Unavailable',
    hint: 'The trading venue is temporarily unavailable. Please try again later.',
    retryable: true,
  },
  'TOKEN_APPROVAL_REQUIRED': {
    title: 'Token Approval Required',
    hint: 'You need to approve the token for trading. Please complete the approval step first.',
    retryable: true,
  },
};

interface JupiterQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  slippageBps: number;
  priceImpactPct: string;
  readableInAmount: number;
  readableOutAmount: number;
  inputDecimals: number;
  outputDecimals: number;
}

interface ZeroxQuote {
  transaction: {
    to: string;
    data: string;
    gas: string;
    gasPrice: string;
    value: string;
  };
  buyAmount: string;
  buyToken: string;
  sellAmount: string;
  sellToken: string;
  issues?: {
    allowance?: {
      spender: string;
      amount: string;
    };
  };
  readableBuyAmount: number;
  readableSellAmount: number;
  sellDecimals: number;
  buyDecimals: number;
  liquidityAvailable: boolean;
}

const VENUE_DISPLAY = {
  jupiter: { name: 'Jupiter', icon: 'Solana DEX', fee: '0.1%' },
  zerox: { name: '0x', icon: 'Base DEX', fee: '0.15%' },
  binance: { name: 'Binance', icon: 'CEX', fee: '0.1%' },
  kraken: { name: 'Kraken', icon: 'CEX', fee: '0.26%' },
  coinbase: { name: 'Coinbase', icon: 'CEX', fee: '0.6%' },
};

export default function ReviewTrade() {
  const [, setLocation] = useLocation();
  const [match, params] = useRoute("/review/:slug");
  const { toast } = useToast();
  const slug = params?.slug;

  const [editableSize, setEditableSize] = useState<string>('');
  const [slippage, setSlippage] = useState<number>(1.0);
  const [acknowledged, setAcknowledged] = useState(false);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [jupiterQuote, setJupiterQuote] = useState<JupiterQuote | null>(null);
  const [zeroxQuote, setZeroxQuote] = useState<ZeroxQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [walletExecuting, setWalletExecuting] = useState(false);
  const [pendingTxHash, setPendingTxHash] = useState<`0x${string}` | undefined>(undefined);
  const reviewLoggedRef = useRef(false);
  
  // Solana wallet hooks
  const { connection } = useConnection();
  const { publicKey, signTransaction, connect, connected, connecting, wallet, wallets, select } = useWallet();

  // EVM wallet hooks (wagmi)
  const { address: evmAddress, isConnected: evmConnected } = useAccount();
  const { connect: evmConnect, isPending: evmConnecting } = useConnect();
  const { sendTransactionAsync } = useSendTransaction();
  const { data: txReceipt, isLoading: txWaiting, isSuccess: txConfirmed, isError: txError } = useWaitForTransactionReceipt({
    hash: pendingTxHash,
  });

  const { data: user, isLoading: authLoading } = useQuery<{ id: string; email: string } | null>({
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

  // Fetch user preferences for degen mode and default settings
  const { data: userPrefs } = useQuery<{
    degenMode: boolean;
    defaultSlippageTolerance: number | null;
    defaultSizingVenue: Record<string, { sizeType: string; sizeValue: number }> | null;
    region: string | null;
  } | null>({
    queryKey: ['/api/preferences'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/preferences', { credentials: 'include' });
        if (!res.ok) return null;
        return res.json();
      } catch {
        return null;
      }
    },
    enabled: !!user,
  });

  const { data: intent, isLoading, error } = useQuery<ExecutableIntent>({
    queryKey: ['/api/intents/slug', slug],
    queryFn: async () => {
      const res = await fetch(`/api/intents/slug/${slug}`);
      if (!res.ok) throw new Error('Intent not found');
      return res.json();
    },
    enabled: !!slug,
  });

  // Log review_started event when user opens review page (once per session)
  useEffect(() => {
    if (intent && user && !reviewLoggedRef.current) {
      reviewLoggedRef.current = true;
      apiRequest('POST', `/api/intents/${intent.id}/review-started`, {})
        .catch((err) => console.error('Failed to log review started:', err));
    }
  }, [intent, user]);

  // Initialize slippage from user preferences when loaded
  useEffect(() => {
    if (userPrefs?.defaultSlippageTolerance) {
      setSlippage(userPrefs.defaultSlippageTolerance);
    }
  }, [userPrefs?.defaultSlippageTolerance]);

  // Initialize editable size from per-venue defaults if available
  // Only apply when size type matches to avoid confusion (e.g., applying units default to notional intent)
  useEffect(() => {
    if (intent && userPrefs?.defaultSizingVenue) {
      const venueId = intent.venue.toLowerCase();
      const venueSizing = userPrefs.defaultSizingVenue[venueId];
      if (venueSizing && venueSizing.sizeType === intent.sizeType.toLowerCase()) {
        // Size type matches - apply the user's default
        setEditableSize(venueSizing.sizeValue.toString());
      }
      // If types don't match, keep the intent's original size (editableSize stays null)
    }
  }, [intent, userPrefs?.defaultSizingVenue]);

  // Check if this is a Jupiter (Solana) trade or 0x (Base) trade
  const isJupiterTrade = intent?.venue?.toLowerCase() === 'jupiter';
  const isZeroxTrade = intent?.venue?.toLowerCase() === 'zerox';
  
  // CEX venues
  const CEX_VENUES = ['binance', 'kraken', 'coinbase'];
  const isCexTrade = intent ? CEX_VENUES.includes(intent.venue.toLowerCase()) : false;
  
  // Region check for CEX venues (V1: default to US region)
  const { data: regionCheck, isLoading: regionCheckLoading } = useQuery<{
    allowed: boolean;
    reason?: string;
  }>({
    queryKey: ['/api/cex', intent?.venue?.toLowerCase(), 'region-check', intent?.intentType],
    queryFn: async () => {
      if (!intent || !isCexTrade) return { allowed: true };
      const venue = intent.venue.toLowerCase();
      const intentType = intent.intentType?.toLowerCase() === 'perp' ? 'perp' : 'spot';
      const res = await fetch(`/api/cex/${venue}/region-check?region=US&type=${intentType}`, { 
        credentials: 'include' 
      });
      if (!res.ok) return { allowed: true }; // Default to allowed on error
      return res.json();
    },
    enabled: !!intent && isCexTrade && !!user,
  });
  
  // Fetch Jupiter quote when intent loads and for Solana trades
  const fetchJupiterQuote = useCallback(async () => {
    if (!intent || !isJupiterTrade) return;
    
    setQuoteLoading(true);
    try {
      const currentSize = editableSize || intent.sizeValue;
      const res = await apiRequest('POST', '/api/jupiter/quote', {
        instrumentId: intent.instrumentId,
        side: intent.side,
        amount: parseFloat(currentSize),
        slippageBps: Math.round(slippage * 100), // Convert percentage to basis points
      });
      const quote = await res.json();
      if (!quote.error) {
        setJupiterQuote(quote);
      } else {
        console.error('Jupiter quote error:', quote);
        toast({
          title: "Quote Error",
          description: quote.message || "Failed to get price quote",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Failed to fetch Jupiter quote:', error);
    } finally {
      setQuoteLoading(false);
    }
  }, [intent, isJupiterTrade, editableSize, slippage, toast]);

  // Fetch quote when intent loads or size/slippage changes
  useEffect(() => {
    if (intent && isJupiterTrade && user) {
      const timer = setTimeout(() => {
        fetchJupiterQuote();
      }, 500); // Debounce quote fetching
      return () => clearTimeout(timer);
    }
  }, [intent, isJupiterTrade, user, fetchJupiterQuote]);

  // Execute Jupiter swap via wallet
  const executeJupiterSwap = async () => {
    if (!publicKey || !signTransaction || !jupiterQuote || !intent) {
      toast({
        title: "Wallet Required",
        description: "Please connect your Solana wallet to execute this trade",
        variant: "destructive",
      });
      return;
    }

    setWalletExecuting(true);
    try {
      // Log execution attempt
      await apiRequest('POST', '/api/execute', {
        intentId: intent.id,
        executedSizeValue: editableSize || intent.sizeValue,
        slippageTolerance: slippage,
        reviewAcknowledged: true,
      });

      // Get swap transaction from Jupiter
      const swapRes = await apiRequest('POST', '/api/jupiter/swap', {
        userPublicKey: publicKey.toString(),
        quoteResponse: jupiterQuote,
        priorityFee: 10000,
      });
      const swapData = await swapRes.json();
      
      if (swapData.error) {
        throw new Error(swapData.message || 'Failed to build swap transaction');
      }

      // Decode base64 transaction (browser-safe, no Buffer dependency)
      const binaryString = atob(swapData.swapTransaction);
      const txBytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        txBytes[i] = binaryString.charCodeAt(i);
      }
      const transaction = VersionedTransaction.deserialize(txBytes);
      
      // Sign the transaction with wallet
      const signedTx = await signTransaction(transaction);
      
      // Broadcast the transaction
      const signature = await connection.sendRawTransaction(signedTx.serialize(), {
        skipPreflight: true,
        maxRetries: 2,
      });

      // Wait for confirmation
      const confirmation = await connection.confirmTransaction(signature, 'confirmed');
      
      if (confirmation.value.err) {
        // Log failure to backend
        await apiRequest('POST', '/api/jupiter/log-result', {
          intentId: intent.id,
          success: false,
          txHash: signature,
          errorMessage: 'Transaction failed on-chain',
        }).catch(console.error);
        throw new Error('Transaction failed on-chain');
      }

      const explorerUrl = `https://solscan.io/tx/${signature}`;
      
      // Log success to backend
      await apiRequest('POST', '/api/jupiter/log-result', {
        intentId: intent.id,
        success: true,
        txHash: signature,
        explorerUrl,
      }).catch(console.error);
      
      setExecutionResult({
        success: true,
        txHash: signature,
        explorerUrl,
      });

      toast({
        title: "Trade Executed!",
        description: `Transaction: ${signature.slice(0, 8)}...`,
      });

    } catch (error: any) {
      console.error('Jupiter swap error:', error);
      
      // Categorize error for better recovery hints
      let errorCode = 'UNKNOWN';
      const errorMsg = error.message?.toLowerCase() || '';
      
      if (errorMsg.includes('rejected') || errorMsg.includes('cancelled') || errorMsg.includes('user denied')) {
        errorCode = 'WALLET_REJECTED';
      } else if (errorMsg.includes('slippage') || errorMsg.includes('price impact')) {
        errorCode = 'SLIPPAGE_EXCEEDED';
      } else if (errorMsg.includes('insufficient') || errorMsg.includes('balance')) {
        errorCode = 'INSUFFICIENT_BALANCE';
      } else if (errorMsg.includes('network') || errorMsg.includes('timeout') || errorMsg.includes('connection')) {
        errorCode = 'NETWORK_ERROR';
      } else if (errorMsg.includes('expired') || errorMsg.includes('stale')) {
        errorCode = 'QUOTE_EXPIRED';
      }
      
      // Log failure to backend
      await apiRequest('POST', '/api/jupiter/log-result', {
        intentId: intent.id,
        success: false,
        errorMessage: error.message || 'Swap failed',
        errorCode,
      }).catch(console.error);
      
      setExecutionResult({
        success: false,
        errorMessage: error.message || 'Swap failed',
        errorCode,
      });
      toast({
        title: "Swap Failed",
        description: error.message || 'Transaction could not be completed',
        variant: "destructive",
      });
    } finally {
      setWalletExecuting(false);
    }
  };

  // Connect Solana wallet handler
  const handleConnectWallet = async () => {
    try {
      if (wallets.length === 0) {
        toast({
          title: "No Wallet Found",
          description: "Please install Phantom or another Solana wallet",
          variant: "destructive",
        });
        return;
      }
      // Select Phantom if available, otherwise first wallet
      const phantomWallet = wallets.find(w => w.adapter.name === 'Phantom');
      if (phantomWallet && !wallet) {
        select(phantomWallet.adapter.name);
      }
      await connect();
    } catch (error: any) {
      console.error('Wallet connection error:', error);
      toast({
        title: "Connection Failed",
        description: error.message || 'Could not connect wallet',
        variant: "destructive",
      });
    }
  };

  // Connect EVM wallet handler (for Base chain)
  const handleConnectEvmWallet = async () => {
    try {
      evmConnect({ connector: injected() });
    } catch (error: any) {
      console.error('EVM wallet connection error:', error);
      toast({
        title: "Connection Failed",
        description: error.message || 'Could not connect wallet',
        variant: "destructive",
      });
    }
  };

  // Fetch 0x quote for Base trades
  const fetchZeroxQuote = useCallback(async () => {
    if (!intent || !isZeroxTrade || !evmAddress) return;
    
    setQuoteLoading(true);
    try {
      const currentSize = editableSize || intent.sizeValue;
      const res = await apiRequest('POST', '/api/zerox/quote', {
        instrumentId: intent.instrumentId,
        side: intent.side,
        sellAmount: currentSize, // Will be converted to wei by backend based on token
        taker: evmAddress,
        slippageBps: Math.round(slippage * 100),
      });
      const quote = await res.json();
      if (!quote.error && quote.liquidityAvailable) {
        setZeroxQuote(quote);
      } else {
        console.error('0x quote error:', quote);
        toast({
          title: "Quote Error",
          description: quote.message || quote.error || "Failed to get price quote",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Failed to fetch 0x quote:', error);
    } finally {
      setQuoteLoading(false);
    }
  }, [intent, isZeroxTrade, evmAddress, editableSize, slippage, toast]);

  // Fetch 0x quote when EVM wallet connected
  useEffect(() => {
    if (intent && isZeroxTrade && user && evmConnected && evmAddress) {
      const timer = setTimeout(() => {
        fetchZeroxQuote();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [intent, isZeroxTrade, user, evmConnected, evmAddress, fetchZeroxQuote]);

  // Execute 0x swap via EVM wallet
  const executeZeroxSwap = async () => {
    if (!evmAddress || !zeroxQuote || !intent) {
      toast({
        title: "Wallet Required",
        description: "Please connect your EVM wallet to execute this trade",
        variant: "destructive",
      });
      return;
    }

    setWalletExecuting(true);
    try {
      // Log execution attempt - check response before proceeding
      const executeRes = await apiRequest('POST', '/api/execute', {
        intentId: intent.id,
        executedSizeValue: editableSize || intent.sizeValue,
        slippageTolerance: slippage,
        reviewAcknowledged: true,
      });
      
      const executeData = await executeRes.json();
      if (!executeRes.ok || executeData.error) {
        throw new Error(executeData.error || 'Failed to log execution attempt');
      }

      // Execute transaction via wallet
      const txHash = await sendTransactionAsync({
        to: zeroxQuote.transaction.to as `0x${string}`,
        data: zeroxQuote.transaction.data as `0x${string}`,
        value: BigInt(zeroxQuote.transaction.value || '0'),
        gas: BigInt(zeroxQuote.transaction.gas || '200000'),
      });

      setPendingTxHash(txHash);

      toast({
        title: "Transaction Sent",
        description: `Waiting for confirmation...`,
      });

    } catch (error: any) {
      console.error('0x swap error:', error);
      
      // Categorize error for better recovery hints
      let errorCode = 'UNKNOWN';
      const errorMsg = error.message?.toLowerCase() || '';
      
      if (errorMsg.includes('rejected') || errorMsg.includes('cancelled') || errorMsg.includes('user denied')) {
        errorCode = 'WALLET_REJECTED';
      } else if (errorMsg.includes('slippage') || errorMsg.includes('price impact')) {
        errorCode = 'SLIPPAGE_EXCEEDED';
      } else if (errorMsg.includes('insufficient') || errorMsg.includes('balance') || errorMsg.includes('funds')) {
        errorCode = 'INSUFFICIENT_BALANCE';
      } else if (errorMsg.includes('network') || errorMsg.includes('timeout') || errorMsg.includes('connection')) {
        errorCode = 'NETWORK_ERROR';
      } else if (errorMsg.includes('expired') || errorMsg.includes('stale')) {
        errorCode = 'QUOTE_EXPIRED';
      } else if (errorMsg.includes('approval') || errorMsg.includes('allowance')) {
        errorCode = 'TOKEN_APPROVAL_REQUIRED';
      }
      
      // Log failure to backend
      await apiRequest('POST', '/api/zerox/log-result', {
        intentId: intent.id,
        success: false,
        errorMessage: error.message || 'Swap failed',
        errorCode,
      }).catch(console.error);
      
      setExecutionResult({
        success: false,
        errorMessage: error.message || 'Swap failed',
        errorCode,
      });
      toast({
        title: "Swap Failed",
        description: error.message || 'Transaction could not be completed',
        variant: "destructive",
      });
      setWalletExecuting(false);
    }
  };

  // Handle EVM transaction confirmation
  useEffect(() => {
    if (txConfirmed && txReceipt && pendingTxHash && intent) {
      const explorerUrl = `https://basescan.org/tx/${pendingTxHash}`;
      
      // Log success to backend
      apiRequest('POST', '/api/zerox/log-result', {
        intentId: intent.id,
        success: true,
        txHash: pendingTxHash,
        explorerUrl,
      }).catch(console.error);
      
      setExecutionResult({
        success: true,
        txHash: pendingTxHash,
        explorerUrl,
      });

      toast({
        title: "Trade Executed!",
        description: `Transaction: ${pendingTxHash.slice(0, 8)}...`,
      });

      setPendingTxHash(undefined);
      setWalletExecuting(false);
    }
  }, [txConfirmed, txReceipt, pendingTxHash, intent, toast]);

  // Handle EVM transaction error
  useEffect(() => {
    if (txError && pendingTxHash && intent) {
      // On-chain reverts are typically slippage or balance issues
      const errorCode = 'SLIPPAGE_EXCEEDED'; // Most common cause of on-chain reverts
      
      // Log failure to backend
      apiRequest('POST', '/api/zerox/log-result', {
        intentId: intent.id,
        success: false,
        txHash: pendingTxHash,
        errorMessage: 'Transaction failed on-chain - likely due to price movement or slippage',
        errorCode,
      }).catch(console.error);
      
      setExecutionResult({
        success: false,
        errorMessage: 'Transaction was reverted on-chain. This usually happens when the price moved too much.',
        errorCode,
      });

      toast({
        title: "Transaction Failed",
        description: "The transaction was reverted on-chain",
        variant: "destructive",
      });

      setPendingTxHash(undefined);
      setWalletExecuting(false);
    }
  }, [txError, pendingTxHash, intent, toast]);

  const executeMutation = useMutation({
    mutationFn: async ({ intentId, size, slippageTolerance, reviewAcknowledged }: { 
      intentId: string; 
      size: string; 
      slippageTolerance: number;
      reviewAcknowledged: boolean;
    }): Promise<ExecutionResult> => {
      const res = await apiRequest('POST', '/api/execute', {
        intentId,
        executedSizeValue: size,
        slippageTolerance,
        reviewAcknowledged,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setExecutionResult(data);
      if (data.success) {
        toast({
          title: "Trade Executed",
          description: data.txHash 
            ? `Transaction: ${data.txHash.slice(0, 8)}...` 
            : "Order submitted successfully",
        });
      } else {
        toast({
          title: "Execution Failed",
          description: data.errorMessage || "Trade could not be executed",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to execute trade",
        variant: "destructive",
      });
    },
  });

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading trade details...</p>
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

  if (!user) {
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
              <Wallet className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Login Required</h2>
              <p className="text-muted-foreground mb-6">
                You need to log in to execute this trade.
              </p>
              <Link href="/auth">
                <Button data-testid="button-login">
                  Login to Execute
                </Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (executionResult) {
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
        <main className="container mx-auto px-4 py-8 max-w-md">
          <Card>
            <CardContent className="pt-6 text-center">
              {executionResult.success ? (
                <>
                  <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-4" />
                  <h2 className="text-xl font-semibold mb-2">Trade Executed!</h2>
                  <p className="text-muted-foreground mb-4">
                    Your trade has been submitted successfully.
                  </p>
                  {executionResult.txHash && (
                    <div className="bg-muted p-3 rounded-md mb-4">
                      <p className="text-sm text-muted-foreground mb-1">Transaction Hash</p>
                      <code className="text-xs font-mono break-all">{executionResult.txHash}</code>
                    </div>
                  )}
                  {executionResult.venueOrderId && (
                    <div className="bg-muted p-3 rounded-md mb-4">
                      <p className="text-sm text-muted-foreground mb-1">Order ID</p>
                      <code className="text-xs font-mono">{executionResult.venueOrderId}</code>
                    </div>
                  )}
                  {executionResult.explorerUrl && (
                    <a 
                      href={executionResult.explorerUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-primary hover:underline"
                    >
                      View on Explorer
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </>
              ) : (() => {
                const errorHint = executionResult.errorCode 
                  ? ERROR_RECOVERY_HINTS[executionResult.errorCode] 
                  : null;
                const displayTitle = errorHint?.title || 'Execution Failed';
                const displayHint = errorHint?.hint || '';
                const canRetry = errorHint ? errorHint.retryable : true;
                const suggestSlippageAdjust = errorHint?.adjustSlippage || false;

                return (
                  <>
                    <AlertCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
                    <h2 className="text-xl font-semibold mb-2" data-testid="text-error-title">{displayTitle}</h2>
                    <p className="text-muted-foreground mb-2">
                      {executionResult.errorMessage || "The trade could not be executed."}
                    </p>
                    {displayHint && (
                      <p className="text-sm text-muted-foreground mb-4 bg-muted p-3 rounded-md">
                        {displayHint}
                      </p>
                    )}
                    {executionResult.errorCode && (
                      <p className="text-xs text-muted-foreground mb-4">
                        Error code: <code>{executionResult.errorCode}</code>
                      </p>
                    )}
                    <div className="flex flex-col gap-2 w-full">
                      {canRetry && (
                        <Button 
                          onClick={() => {
                            // If slippage adjustment suggested, increase slippage before retry
                            if (suggestSlippageAdjust) {
                              setSlippage(prev => Math.min(prev + 0.5, 5)); // Increase by 0.5%, max 5%
                            }
                            setExecutionResult(null);
                            setAcknowledged(false);
                          }}
                          data-testid="button-retry"
                        >
                          <RefreshCw className="mr-2 h-4 w-4" />
                          {suggestSlippageAdjust ? 'Retry with Higher Slippage' : 'Try Again'}
                        </Button>
                      )}
                      {!canRetry && (
                        <Button 
                          variant="outline"
                          onClick={() => {
                            setExecutionResult(null);
                            setAcknowledged(false);
                          }}
                          data-testid="button-go-back"
                        >
                          <ArrowLeft className="mr-2 h-4 w-4" />
                          Go Back
                        </Button>
                      )}
                    </div>
                  </>
                );
              })()}
            </CardContent>
            <CardFooter className="flex justify-center">
              <Link href="/">
                <Button variant="outline" data-testid="button-done">
                  Done
                </Button>
              </Link>
            </CardFooter>
          </Card>
        </main>
      </div>
    );
  }

  const isBuy = intent.side.toLowerCase() === 'buy';
  const isDex = ['jupiter', 'zerox'].includes(intent.venue.toLowerCase());
  const venueInfo = VENUE_DISPLAY[intent.venue.toLowerCase() as keyof typeof VENUE_DISPLAY];
  const currentSize = editableSize || intent.sizeValue;
  // Degen mode: User preference takes priority, falls back to intent's setting
  // V1 CRITICAL: Degen mode only reduces friction, NEVER bypasses review
  const isDegenMode = userPrefs?.degenMode ?? intent.degenMode;

  const handleExecute = async () => {
    if (!acknowledged) {
      toast({
        title: "Confirmation Required",
        description: "Please acknowledge the risk warning before executing",
        variant: "destructive",
      });
      return;
    }

    // For Jupiter (Solana) trades, use wallet-based execution
    if (isJupiterTrade) {
      if (!connected) {
        toast({
          title: "Wallet Required",
          description: "Please connect your Solana wallet to execute this trade",
          variant: "destructive",
        });
        return;
      }
      await executeJupiterSwap();
      return;
    }

    // For 0x (Base) trades, use EVM wallet-based execution
    if (isZeroxTrade) {
      if (!evmConnected) {
        toast({
          title: "Wallet Required",
          description: "Please connect your EVM wallet to execute this trade",
          variant: "destructive",
        });
        return;
      }
      await executeZeroxSwap();
      return;
    }

    // For other venues (CEX), use standard execution
    executeMutation.mutate({
      intentId: intent.id,
      size: currentSize,
      slippageTolerance: slippage,
      reviewAcknowledged: true,
    });
  };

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

      <main className="container mx-auto px-4 py-8 max-w-lg">
        <div className="mb-6">
          <Link href={`/t/${slug}`}>
            <span className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer">
              <ArrowLeft className="h-4 w-4" />
              Back to Trade Details
            </span>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="flex items-center gap-2">
                Review Trade
              </CardTitle>
              {isDegenMode && (
                <Badge variant="outline" className="border-orange-500 text-orange-600">
                  Degen Mode
                </Badge>
              )}
            </div>
            <CardDescription>
              Confirm the details before executing
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-3">
                {isBuy ? (
                  <div className="p-2 bg-green-500/10 rounded-full">
                    <TrendingUp className="h-5 w-5 text-green-500" />
                  </div>
                ) : (
                  <div className="p-2 bg-red-500/10 rounded-full">
                    <TrendingDown className="h-5 w-5 text-red-500" />
                  </div>
                )}
                <div>
                  <p className={`font-bold text-lg ${isBuy ? 'text-green-600' : 'text-red-600'}`}>
                    {isBuy ? 'BUY' : 'SELL'}
                  </p>
                  <p className="text-sm text-muted-foreground">{intent.instrumentId}</p>
                </div>
              </div>
              <div className="text-right">
                <Badge variant="secondary">{venueInfo?.name || intent.venue}</Badge>
                <p className="text-xs text-muted-foreground mt-1">{venueInfo?.icon}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="size" className="text-sm font-medium">
                  Size ({intent.sizeType === 'notional' ? 'USD' : 'Units'})
                </Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="size"
                    type="number"
                    value={currentSize}
                    onChange={(e) => setEditableSize(e.target.value)}
                    className="font-mono"
                    data-testid="input-size"
                  />
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setEditableSize(intent.sizeValue)}
                    data-testid="button-reset-size"
                  >
                    Reset
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Original: {intent.sizeType === 'notional' ? '$' : ''}{intent.sizeValue}
                  {intent.sizeType === 'units' ? ` ${intent.instrumentId.split('/')[0]}` : ''}
                </p>
              </div>

              <div>
                <Label className="text-sm font-medium">Order Type</Label>
                <p className="text-sm text-muted-foreground mt-1 capitalize">
                  {intent.priceType}
                  {intent.priceType === 'limit' && intent.priceValue && ` @ ${intent.priceValue}`}
                </p>
              </div>

              {isDex && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">Slippage Tolerance</Label>
                    <span className="text-sm font-mono">{slippage.toFixed(1)}%</span>
                  </div>
                  <Slider
                    value={[slippage]}
                    onValueChange={(value) => setSlippage(value[0])}
                    min={0.1}
                    max={5}
                    step={0.1}
                    className="w-full"
                    data-testid="slider-slippage"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>0.1%</span>
                    <span>5%</span>
                  </div>
                </div>
              )}

              <div className="bg-muted/50 p-3 rounded-md">
                <p className="text-sm font-medium mb-2">Estimated Fees</p>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Trading Fee</span>
                  <span>{venueInfo?.fee || '~0.1%'}</span>
                </div>
                {isDex && (
                  <div className="flex justify-between text-sm mt-1">
                    <span className="text-muted-foreground">Network Fee</span>
                    <span>~{intent.chainFamily === 'solana' ? '0.00001 SOL' : '0.0001 ETH'}</span>
                  </div>
                )}
              </div>

              {isJupiterTrade && (
                <div className="bg-primary/5 border border-primary/20 p-3 rounded-md">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">Live Quote</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={fetchJupiterQuote}
                      disabled={quoteLoading}
                      data-testid="button-refresh-quote"
                    >
                      {quoteLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  {jupiterQuote ? (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">You Pay</span>
                        <span className="font-mono">{jupiterQuote.readableInAmount.toFixed(6)}</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className="text-muted-foreground">You Receive</span>
                        <span className="font-mono text-green-600 dark:text-green-400">{jupiterQuote.readableOutAmount.toFixed(6)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground mt-2">
                        <span>Price Impact</span>
                        <span className={parseFloat(jupiterQuote.priceImpactPct) > 1 ? 'text-yellow-600' : ''}>{jupiterQuote.priceImpactPct}%</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {quoteLoading ? 'Fetching quote...' : 'Quote will load when ready'}
                    </p>
                  )}
                </div>
              )}

              {isZeroxTrade && (
                <div className="bg-primary/5 border border-primary/20 p-3 rounded-md">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">Live Quote (Base)</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={fetchZeroxQuote}
                      disabled={quoteLoading || !evmConnected}
                      data-testid="button-refresh-zerox-quote"
                    >
                      {quoteLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  {zeroxQuote ? (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">You Pay</span>
                        <span className="font-mono">{zeroxQuote.readableSellAmount.toFixed(6)}</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className="text-muted-foreground">You Receive</span>
                        <span className="font-mono text-green-600 dark:text-green-400">{zeroxQuote.readableBuyAmount.toFixed(6)}</span>
                      </div>
                      {zeroxQuote.issues?.allowance && (
                        <Alert variant="destructive" className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800">
                          <AlertTriangle className="h-3 w-3 text-yellow-600" />
                          <AlertDescription className="text-xs text-yellow-700 dark:text-yellow-300">
                            Token approval required. You may need to approve the token before swapping.
                          </AlertDescription>
                        </Alert>
                      )}
                    </>
                  ) : evmConnected ? (
                    <p className="text-sm text-muted-foreground">
                      {quoteLoading ? 'Fetching quote...' : 'Quote will load when ready'}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Connect wallet to get quote
                    </p>
                  )}
                </div>
              )}

              {isZeroxTrade && (
                <div className="border rounded-md p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">Base Wallet</p>
                        {evmConnected && evmAddress ? (
                          <p className="text-xs text-muted-foreground font-mono">
                            {evmAddress.slice(0, 6)}...{evmAddress.slice(-4)}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">Not connected</p>
                        )}
                      </div>
                    </div>
                    {evmConnected ? (
                      <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                        Connected
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleConnectEvmWallet}
                        disabled={evmConnecting}
                        data-testid="button-connect-evm-wallet"
                      >
                        {evmConnecting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Connecting...
                          </>
                        ) : (
                          'Connect Wallet'
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {isJupiterTrade && (
                <div className="border rounded-md p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">Solana Wallet</p>
                        {connected && publicKey ? (
                          <p className="text-xs text-muted-foreground font-mono">
                            {publicKey.toString().slice(0, 4)}...{publicKey.toString().slice(-4)}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">Not connected</p>
                        )}
                      </div>
                    </div>
                    {connected ? (
                      <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                        Connected
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleConnectWallet}
                        disabled={connecting}
                        data-testid="button-connect-wallet"
                      >
                        {connecting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Connecting...
                          </>
                        ) : (
                          'Connect Wallet'
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {isCexTrade && regionCheck && !regionCheck.allowed && (
              <Alert variant="destructive" data-testid="alert-region-blocked">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Region Restricted</AlertTitle>
                <AlertDescription className="text-sm">
                  {regionCheck.reason || 'This trade is not available in your region.'}
                </AlertDescription>
              </Alert>
            )}

            {!isDegenMode && (
              <Alert variant="destructive" className="bg-destructive/5 border-destructive/20">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Risk Warning</AlertTitle>
                <AlertDescription className="text-xs">
                  Trading involves significant risk of loss. This is not financial advice. 
                  You are responsible for your own trading decisions. Past performance 
                  does not guarantee future results.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-start gap-3 p-3 bg-muted rounded-md">
              <Checkbox
                id="acknowledge"
                checked={acknowledged}
                onCheckedChange={(checked) => setAcknowledged(!!checked)}
                data-testid="checkbox-acknowledge"
              />
              <Label htmlFor="acknowledge" className="text-sm leading-relaxed cursor-pointer">
                I understand the risks and confirm I want to execute this trade 
                on {venueInfo?.name || intent.venue}. This action cannot be undone.
              </Label>
            </div>
          </CardContent>

          <CardFooter className="flex gap-3">
            <Link href={`/t/${slug}`} className="flex-1">
              <Button variant="outline" className="w-full" data-testid="button-cancel">
                Cancel
              </Button>
            </Link>
            <Button 
              className="flex-1"
              onClick={handleExecute}
              disabled={
                !acknowledged || 
                executeMutation.isPending || 
                walletExecuting ||
                txWaiting ||
                (isJupiterTrade && !connected) ||
                (isJupiterTrade && !jupiterQuote) ||
                (isZeroxTrade && !evmConnected) ||
                (isZeroxTrade && !zeroxQuote) ||
                (isCexTrade && regionCheck && !regionCheck.allowed)
              }
              data-testid="button-execute"
            >
              {isCexTrade && regionCheck && !regionCheck.allowed ? (
                <>
                  <AlertCircle className="mr-2 h-4 w-4" />
                  Region Blocked
                </>
              ) : executeMutation.isPending || walletExecuting || txWaiting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {txWaiting ? 'Confirming...' : walletExecuting ? 'Signing...' : 'Executing...'}
                </>
              ) : isJupiterTrade && !connected ? (
                <>
                  <Wallet className="mr-2 h-4 w-4" />
                  Connect Wallet First
                </>
              ) : isJupiterTrade && !jupiterQuote ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading Quote...
                </>
              ) : isZeroxTrade && !evmConnected ? (
                <>
                  <Wallet className="mr-2 h-4 w-4" />
                  Connect Wallet First
                </>
              ) : isZeroxTrade && !zeroxQuote ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading Quote...
                </>
              ) : (
                <>
                  Execute Trade
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </CardFooter>
        </Card>

        <p className="text-xs text-center text-muted-foreground mt-4">
          Disclosures v{intent.disclosuresVersion} • Trade at your own risk
        </p>
      </main>
    </div>
  );
}
