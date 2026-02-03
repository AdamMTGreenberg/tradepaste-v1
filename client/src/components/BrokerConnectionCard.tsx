import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface BrokerConnectionCardProps {
  brokerName: string;
  logo?: string;
  status: "connected" | "disconnected" | "authorizing";
  scopes?: string[];
  lastSync?: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

export default function BrokerConnectionCard({
  brokerName,
  logo,
  status,
  scopes = [],
  lastSync,
  onConnect,
  onDisconnect
}: BrokerConnectionCardProps) {
  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
        <div className="flex items-center gap-3">
          {logo && (
            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
              <span className="text-xs font-semibold">{brokerName.substring(0, 2).toUpperCase()}</span>
            </div>
          )}
          <div>
            <h3 className="font-semibold text-base">{brokerName}</h3>
            {lastSync && (
              <p className="text-xs text-muted-foreground">
                Last sync: {lastSync}
              </p>
            )}
          </div>
        </div>
        <Badge 
          variant={
            status === "connected" ? "default" :
            status === "authorizing" ? "secondary" :
            "outline"
          }
          className="text-xs"
        >
          {status === "connected" && <CheckCircle2 className="h-3 w-3 mr-1" />}
          {status === "disconnected" && <XCircle className="h-3 w-3 mr-1" />}
          {status === "authorizing" && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {scopes.length > 0 && (
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Scopes Granted</div>
            <div className="flex flex-wrap gap-2">
              {scopes.map((scope, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {scope}
                </Badge>
              ))}
            </div>
          </div>
        )}
        
        <div className="flex gap-2">
          {status === "connected" ? (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={onDisconnect}
              data-testid={`button-disconnect-${brokerName.toLowerCase()}`}
              className="flex-1"
            >
              Disconnect
            </Button>
          ) : (
            <Button 
              size="sm" 
              onClick={onConnect}
              data-testid={`button-connect-${brokerName.toLowerCase()}`}
              className="flex-1"
              disabled={status === "authorizing"}
            >
              {status === "authorizing" ? "Authorizing..." : "Connect"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
