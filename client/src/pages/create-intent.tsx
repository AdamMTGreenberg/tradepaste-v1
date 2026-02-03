import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft, Share2, Copy, CheckCircle2, LogIn } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const PROHIBITED_WORDS = ['guarantee', 'sure thing', 'risk-free', 'easy money', 'you should'];

const createIntentSchema = z.object({
  venue: z.enum(['jupiter', 'zerox', 'binance', 'kraken', 'coinbase'], {
    required_error: 'Please select a venue',
  }),
  intentType: z.enum(['spot', 'perp', 'swap']).default('spot'),
  instrumentId: z.string().min(1, 'Trading pair is required').max(50, 'Trading pair too long'),
  side: z.enum(['buy', 'sell']),
  sizeType: z.enum(['notional', 'units']),
  sizeValue: z.string().min(1, 'Size is required').refine(
    (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
    'Size must be a positive number'
  ),
  priceType: z.enum(['market', 'limit']),
  priceValue: z.string().optional(),
  degenMode: z.boolean().default(false),
  notes: z.string().max(500, 'Notes too long').optional().refine(
    (val) => {
      if (!val) return true;
      const normalized = val.toLowerCase().replace(/[^a-z\s]/g, ' ');
      for (const phrase of PROHIBITED_WORDS) {
        const regex = new RegExp(`\\b${phrase.toLowerCase().replace(/\s+/g, '\\s+')}\\b`);
        if (regex.test(normalized)) {
          return false;
        }
      }
      return true;
    },
    'Notes contain prohibited language (no guarantees, financial advice, or promotional claims)'
  ),
}).refine(
  (data) => data.priceType !== 'limit' || (data.priceValue && data.priceValue.length > 0),
  { message: 'Limit orders require a price', path: ['priceValue'] }
);

type CreateIntentFormData = z.infer<typeof createIntentSchema>;

interface CreateIntentResponse {
  intent: any;
  shareUrl: string;
}

export default function CreateIntent() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [createdIntent, setCreatedIntent] = useState<CreateIntentResponse | null>(null);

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

  const form = useForm<CreateIntentFormData>({
    resolver: zodResolver(createIntentSchema),
    defaultValues: {
      venue: undefined,
      intentType: 'spot',
      instrumentId: '',
      side: 'buy',
      sizeType: 'notional',
      sizeValue: '',
      priceType: 'market',
      priceValue: '',
      degenMode: false,
      notes: '',
    },
  });

  const watchVenue = form.watch('venue');
  const watchPriceType = form.watch('priceType');
  const isDex = ['jupiter', 'zerox'].includes(watchVenue || '');

  const createMutation = useMutation({
    mutationFn: async (data: CreateIntentFormData): Promise<CreateIntentResponse> => {
      const res = await apiRequest('POST', '/api/intents', {
        ...data,
        chainFamily: isDex ? (data.venue === 'jupiter' ? 'solana' : 'evm') : null,
        chainId: data.venue === 'jupiter' ? 'mainnet' : data.venue === 'zerox' ? '8453' : null,
        priceValue: data.priceType !== 'market' ? data.priceValue : null,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setCreatedIntent(data);
      queryClient.invalidateQueries({ queryKey: ['/api/intents'] });
      toast({
        title: "Trade Created",
        description: "Your trade intent has been created and is ready to share.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create trade intent",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CreateIntentFormData) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to create trade intents",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(data);
  };

  const copyToClipboard = () => {
    if (createdIntent) {
      const fullUrl = window.location.origin + createdIntent.shareUrl;
      navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Copied!",
        description: "Trade link copied to clipboard",
      });
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (createdIntent) {
    const fullUrl = window.location.origin + createdIntent.shareUrl;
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
            <CardHeader className="text-center">
              <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-2" />
              <CardTitle>Trade Created!</CardTitle>
              <CardDescription>Share this link with your followers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Input 
                  value={fullUrl} 
                  readOnly 
                  className="font-mono text-sm"
                  data-testid="input-share-url"
                />
                <Button 
                  size="icon" 
                  variant="outline" 
                  onClick={copyToClipboard}
                  data-testid="button-copy-url"
                >
                  {copied ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-2">
              <Link href={createdIntent.shareUrl}>
                <Button className="w-full" data-testid="button-view-trade">
                  <Share2 className="mr-2 h-4 w-4" />
                  View Trade
                </Button>
              </Link>
              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => {
                  setCreatedIntent(null);
                  form.reset();
                }}
                data-testid="button-create-another"
              >
                Create Another
              </Button>
            </CardFooter>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/">
            <span className="text-xl font-bold text-primary cursor-pointer" data-testid="link-home">TradePaste</span>
          </Link>
          <div className="flex items-center gap-2">
            {!user && (
              <Link href="/auth">
                <Button variant="outline" size="sm" data-testid="button-login">
                  <LogIn className="mr-2 h-4 w-4" />
                  Login
                </Button>
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-md">
        <div className="mb-6">
          <Link href="/">
            <span className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer">
              <ArrowLeft className="h-4 w-4" />
              Back
            </span>
          </Link>
        </div>

        {!user && (
          <Card className="mb-6 border-yellow-500/50 bg-yellow-500/5">
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <LogIn className="h-5 w-5 text-yellow-600" />
                <div>
                  <p className="font-medium text-sm">Login Required</p>
                  <p className="text-sm text-muted-foreground">
                    You need to{' '}
                    <Link href="/auth">
                      <span className="text-primary underline cursor-pointer">log in</span>
                    </Link>
                    {' '}to create trade intents.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Create Trade Intent</CardTitle>
            <CardDescription>
              Create a structured trade intent to share with your followers
            </CardDescription>
          </CardHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="venue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Venue *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-venue">
                            <SelectValue placeholder="Select venue" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="jupiter">Jupiter (Solana DEX)</SelectItem>
                          <SelectItem value="zerox">0x (Base DEX)</SelectItem>
                          <SelectItem value="binance">Binance (CEX - Stubbed)</SelectItem>
                          <SelectItem value="kraken">Kraken (CEX - Stubbed)</SelectItem>
                          <SelectItem value="coinbase">Coinbase (CEX - Stubbed)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="instrumentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Trading Pair *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={isDex ? "SOL/USDC" : "BTC/USDT"}
                            {...field}
                            onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                            data-testid="input-instrument"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="side"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Side *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-side">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="buy">Buy</SelectItem>
                            <SelectItem value="sell">Sell</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="sizeType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Size Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-size-type">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="notional">$ Amount</SelectItem>
                            <SelectItem value="units">Units</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="sizeValue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Size *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="100"
                            {...field}
                            data-testid="input-size"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="priceType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Price Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-price-type">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="market">Market</SelectItem>
                            <SelectItem value="limit">Limit</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {watchPriceType === 'limit' && (
                    <FormField
                      control={form.control}
                      name="priceValue"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Limit Price</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="0.00"
                              {...field}
                              data-testid="input-price"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Add context for your followers..."
                          className="resize-none"
                          {...field}
                          data-testid="textarea-notes"
                        />
                      </FormControl>
                      <FormDescription>
                        No financial advice, guarantees, or promotional language allowed
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="degenMode"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between p-3 bg-muted rounded-md">
                      <div>
                        <FormLabel className="text-sm font-medium">Degen Mode</FormLabel>
                        <FormDescription className="text-xs">
                          Reduce friction (review still required)
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-degen-mode"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>

              <CardFooter>
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={createMutation.isPending || !user}
                  data-testid="button-create-intent"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Trade Intent'}
                </Button>
              </CardFooter>
            </form>
          </Form>
        </Card>
      </main>
    </div>
  );
}
