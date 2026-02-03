import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";

interface RiskWarningBannerProps {
  type?: "warning" | "info";
  message: string;
  expandedMessage?: string;
}

export default function RiskWarningBanner({ 
  type = "warning", 
  message, 
  expandedMessage 
}: RiskWarningBannerProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Alert variant={type === "warning" ? "destructive" : "default"}>
      <div className="flex items-start gap-3">
        {type === "warning" ? (
          <AlertTriangle className="h-5 w-5 mt-0.5 flex-shrink-0" />
        ) : (
          <Info className="h-5 w-5 mt-0.5 flex-shrink-0" />
        )}
        <div className="flex-1 space-y-2">
          <AlertDescription className="text-sm">
            {message}
          </AlertDescription>
          {expandedMessage && expanded && (
            <AlertDescription className="text-xs text-muted-foreground border-t pt-2">
              {expandedMessage}
            </AlertDescription>
          )}
          {expandedMessage && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(!expanded)}
              className="h-auto p-0 text-xs hover:bg-transparent"
              data-testid="button-learn-more"
            >
              {expanded ? "Show less" : "Learn more"}
            </Button>
          )}
        </div>
      </div>
    </Alert>
  );
}
