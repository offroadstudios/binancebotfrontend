import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, RefreshCw, Download } from 'lucide-react';

// Import individual log components
import ServerLogs from './logs/ServerLogs';
import FrontendLogs from './logs/FrontendLogs';
import TradeLogs from './logs/TradeLogs';
import RedisLogs from './logs/RedisLogs';
import ErrorLogs from './logs/ErrorLogs';

const Logs = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = () => {
    // Search functionality will be handled by individual components
    console.log('Searching logs:', searchQuery);
  };

  const handleRefresh = () => {
    setIsLoading(true);
    // Trigger refresh in all log components
    window.dispatchEvent(new CustomEvent('refreshLogs'));
    setTimeout(() => setIsLoading(false), 1000);
  };

  const handleExport = () => {
    // Export all logs
    window.dispatchEvent(new CustomEvent('exportLogs'));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>System Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <Input
                placeholder="Search across all logs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button onClick={handleSearch} disabled={isLoading}>
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            <Button onClick={handleRefresh} variant="outline" disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh All
            </Button>
            <Button onClick={handleExport} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>

          <Tabs defaultValue="server" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="server">Server</TabsTrigger>
              <TabsTrigger value="frontend">Frontend</TabsTrigger>
              <TabsTrigger value="trade">Trade</TabsTrigger>
              <TabsTrigger value="redis">Redis</TabsTrigger>
              <TabsTrigger value="errors">Errors</TabsTrigger>
            </TabsList>

            <TabsContent value="server" className="mt-4">
              <ServerLogs />
            </TabsContent>

            <TabsContent value="frontend" className="mt-4">
              <FrontendLogs />
            </TabsContent>

            <TabsContent value="trade" className="mt-4">
              <TradeLogs />
            </TabsContent>

            <TabsContent value="redis" className="mt-4">
              <RedisLogs />
            </TabsContent>

            <TabsContent value="errors" className="mt-4">
              <ErrorLogs />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Logs;















