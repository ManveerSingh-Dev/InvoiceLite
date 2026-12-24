'use client';

import * as React from 'react';
import { useFestiveOverlay } from '@/components/providers/festive-overlay-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';

export function DesignSystemPreview() {
  const { theme, resolvedTheme } = useTheme();
  const { overlay } = useFestiveOverlay();
  const { toast } = useToast();
  const [checked, setChecked] = React.useState(true);
  const [sampleRole, setSampleRole] = React.useState('owner');

  return (
    <div id="tokens" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Theme &amp; Overlay State</CardTitle>
          <CardDescription>
            Base themes (Light / Dark / System) and festive overlays operate independently.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="default">Mode: {theme}</Badge>
            <Badge variant="secondary">Resolved: {resolvedTheme}</Badge>
            <Badge variant="outline">Overlay: {overlay}</Badge>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="info">Info</Badge>
          </div>
          <div className="space-y-2 pt-2">
            <p className="text-xs font-medium text-muted-foreground">Loading Skeleton Primitive</p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </CardContent>
        <CardFooter className="gap-2">
          <Button
            size="sm"
            onClick={() =>
              toast({
                title: 'Design System Ready',
                description: `Active theme: ${resolvedTheme} | Festive overlay: ${overlay}`,
                variant: 'success',
              })
            }
          >
            Trigger Toast
          </Button>

          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                Open Dialog
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Accessible Dialog Primitive</DialogTitle>
                <DialogDescription>
                  Focus is trapped, Escape closes the dialog, and overlays never block interaction.
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Form Primitives</CardTitle>
          <CardDescription>
            Token-styled Input, Label, Select, and Checkbox primitives for future modules.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sample-org">Workspace Name (Preview)</Label>
            <Input id="sample-org" placeholder="Acme Consulting Pvt Ltd" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sample-role">Sample Select</Label>
            <Select value={sampleRole} onValueChange={setSampleRole}>
              <SelectTrigger id="sample-role">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Owner</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="member">Member</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id="sample-check"
              checked={checked}
              onCheckedChange={(v) => setChecked(v === true)}
            />
            <Label htmlFor="sample-check">Respect reduced motion &amp; accessibility tokens</Label>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
