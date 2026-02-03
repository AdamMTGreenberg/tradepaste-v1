import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

const collectionSchema = z.object({
  name: z.string().min(1, "Collection name is required").max(100),
  description: z.string().max(500).optional(),
  linkText: z.string().max(200).optional(),
  expiresInDays: z.number().min(1).max(90).default(30),
  isPublic: z.boolean().default(false),
});

type CollectionFormData = z.infer<typeof collectionSchema>;

interface Trade {
  id: string;
  timestamp: string;
  symbol: string;
  type: string;
  price: string;
  verified: boolean;
}

interface StrategyCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableTrades: Trade[];
  onCreateCollection: (data: CollectionFormData & { tradeIds: string[] }) => void;
}

export default function StrategyCollectionDialog({
  open,
  onOpenChange,
  availableTrades,
  onCreateCollection,
}: StrategyCollectionDialogProps) {
  const [selectedTrades, setSelectedTrades] = useState<string[]>([]);

  const form = useForm<CollectionFormData>({
    resolver: zodResolver(collectionSchema),
    defaultValues: {
      name: "",
      description: "",
      linkText: "",
      expiresInDays: 30,
      isPublic: false,
    },
  });

  const handleSubmit = (data: CollectionFormData) => {
    if (selectedTrades.length === 0) {
      form.setError("root", { message: "Select at least one trade" });
      return;
    }

    onCreateCollection({
      ...data,
      tradeIds: selectedTrades,
    });

    form.reset();
    setSelectedTrades([]);
    onOpenChange(false);
  };

  const toggleTrade = (tradeId: string) => {
    setSelectedTrades((prev) =>
      prev.includes(tradeId)
        ? prev.filter((id) => id !== tradeId)
        : [...prev, tradeId]
    );
  };

  const removeTrade = (tradeId: string) => {
    setSelectedTrades((prev) => prev.filter((id) => id !== tradeId));
  };

  const moveTradeUp = (index: number) => {
    if (index === 0) return;
    setSelectedTrades((prev) => {
      const newOrder = [...prev];
      [newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]];
      return newOrder;
    });
  };

  const moveTradeDown = (index: number) => {
    if (index === selectedTrades.length - 1) return;
    setSelectedTrades((prev) => {
      const newOrder = [...prev];
      [newOrder[index + 1], newOrder[index]] = [newOrder[index], newOrder[index + 1]];
      return newOrder;
    });
  };

  const selectedTradeObjects = selectedTrades
    .map((id) => availableTrades.find((t) => t.id === id))
    .filter(Boolean) as Trade[];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Strategy Collection</DialogTitle>
          <DialogDescription>
            Group multiple trades into a shareable basket. Followers can copy the entire collection at once.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Collection Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., Tech Earnings Play"
                      {...field}
                      data-testid="input-collection-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe your strategy..."
                      rows={3}
                      {...field}
                      data-testid="input-collection-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="linkText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Link Text (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., My Q4 tech strategy - follow this!"
                      {...field}
                      data-testid="input-collection-link-text"
                    />
                  </FormControl>
                  <FormDescription>
                    Custom text that appears when sharing this collection
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="expiresInDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expires In (Days)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="90"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value))}
                        data-testid="input-collection-expires"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isPublic"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0 pt-8">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-collection-public"
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>
                        Make Public
                      </FormLabel>
                      <FormDescription>
                        Allow discovery in social feed
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-3">Select Trades ({selectedTrades.length} selected)</h4>
                {form.formState.errors.root && (
                  <p className="text-sm text-destructive mb-2">{form.formState.errors.root.message}</p>
                )}
                <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto border rounded-md p-3">
                  {availableTrades.map((trade) => (
                    <div
                      key={trade.id}
                      className={`flex items-center gap-3 p-2 rounded-md border hover-elevate cursor-pointer ${
                        selectedTrades.includes(trade.id) ? "bg-muted" : ""
                      }`}
                      onClick={() => toggleTrade(trade.id)}
                      data-testid={`trade-option-${trade.id}`}
                    >
                      <Checkbox
                        checked={selectedTrades.includes(trade.id)}
                        onCheckedChange={() => toggleTrade(trade.id)}
                      />
                      <div className="flex-1 flex items-center gap-2">
                        <span className="text-sm">{trade.timestamp}</span>
                        <Badge variant="outline" className="text-xs">{trade.symbol}</Badge>
                        <span className="text-sm">{trade.type}</span>
                        <span className="text-sm font-medium">${trade.price}</span>
                        {trade.verified && (
                          <Badge variant="secondary" className="text-xs">Verified</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedTradeObjects.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3">Collection Order</h4>
                  <div className="space-y-2">
                    {selectedTradeObjects.map((trade, index) => (
                      <div
                        key={trade.id}
                        className="flex items-center gap-2 p-2 rounded-md border bg-muted/50"
                        data-testid={`selected-trade-${trade.id}`}
                      >
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => moveTradeUp(index)}
                            disabled={index === 0}
                            data-testid={`button-move-up-${trade.id}`}
                          >
                            <GripVertical className="h-3 w-3" />
                          </Button>
                        </div>
                        <span className="text-xs text-muted-foreground w-6">{index + 1}.</span>
                        <div className="flex-1 flex items-center gap-2 text-sm">
                          <span>{trade.timestamp}</span>
                          <Badge variant="outline" className="text-xs">{trade.symbol}</Badge>
                          <span>{trade.type}</span>
                          <span className="font-medium">${trade.price}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => removeTrade(trade.id)}
                          data-testid={`button-remove-${trade.id}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-collection"
              >
                Cancel
              </Button>
              <Button type="submit" data-testid="button-create-collection">
                <Plus className="h-4 w-4 mr-2" />
                Create Collection
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
