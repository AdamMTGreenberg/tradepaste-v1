import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, Share2, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TradeLinkDisplayProps {
  url: string;
  expiresAt: string;
  shareCount?: number;
  followerCount?: number;
  linkText?: string;
  verified?: boolean;
}

export default function TradeLinkDisplay({
  url,
  expiresAt,
  shareCount = 0,
  followerCount = 0,
  linkText,
  verified = false
}: TradeLinkDisplayProps) {
  const [copied, setCopied] = useState(false);
  const [copiedFormatted, setCopiedFormatted] = useState(false);
  const { toast } = useToast();

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast({
      title: "Link copied!",
      description: "Trade link copied to clipboard",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyFormatted = () => {
    // If linkText contains [link] placeholder, replace it with the URL
    // Otherwise, append the URL
    let formattedText = url;
    if (linkText) {
      if (linkText.includes('[link]')) {
        formattedText = linkText.replace('[link]', url);
      } else {
        formattedText = `${linkText} ${url}`;
      }
    }
    
    navigator.clipboard.writeText(formattedText);
    setCopiedFormatted(true);
    toast({
      title: "Formatted link copied!",
      description: "Trade link with formatted text copied to clipboard",
    });
    setTimeout(() => setCopiedFormatted(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg">Shareable Trade Link</CardTitle>
          {verified && (
            <Badge variant="secondary" className="text-xs">
              <Check className="h-3 w-3 mr-1" />
              Verified
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Formatted Link Text (if available) */}
        {linkText && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-muted-foreground">Formatted Text</div>
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted font-mono text-sm break-all">
              <span className="flex-1">{linkText} [link]</span>
              <Button
                size="icon"
                variant="ghost"
                onClick={handleCopyFormatted}
                data-testid="button-copy-formatted"
              >
                {copiedFormatted ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Raw URL */}
        <div className="space-y-2">
          {linkText && <div className="text-sm font-medium text-muted-foreground">Direct URL</div>}
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted font-mono text-sm break-all">
            <span className="flex-1">{url}</span>
            <Button
              size="icon"
              variant="ghost"
              onClick={handleCopy}
              data-testid="button-copy-link"
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm flex-wrap">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Expires: {expiresAt}</span>
          </div>
          <Badge variant="secondary" className="text-xs">
            {shareCount} shares
          </Badge>
          <Badge variant="secondary" className="text-xs">
            {followerCount} followers
          </Badge>
        </div>

        <Button 
          variant="outline" 
          className="w-full"
          data-testid="button-share-link"
        >
          <Share2 className="h-4 w-4 mr-2" />
          Share Link
        </Button>
      </CardContent>
    </Card>
  );
}
