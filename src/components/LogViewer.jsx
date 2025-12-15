import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Filter, Download, RefreshCw, BarChart3 } from 'lucide-react';
import LogsAnalytics from './LogsAnalytics/LogsAnalytics';

const LogViewer = () => {
  const [logs, setLogs] = useState({
    server: [],
    frontend: [],
    trade: [],
    redis: [],
    errors: []
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLogType, setSelectedLogType] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const [logStats, setLogStats] = useState({});

  useEffect(() => {
    fetchLogs();
    fetchLogStats();
    
    // Set up real-time log streaming
    const socket = window.io();
    
    socket.on('logEntry', (logEntry) => {
      setLogs(prevLogs => ({
        ...prevLogs,
        [logEntry.logType]: [logEntry, ...prevLogs[logEntry.logType].slice(0, 99)]
      }));
    });

    socket.on('logStats', (stats) => {
      setLogStats(stats);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      // Try to get logs from past 30 minutes (to catch older logs)
      const now = Date.now();
      const thirtyMinutesAgo = now - (30 * 60 * 1000);
      const response = await fetch(`/api/logs/time-range?start=${thirtyMinutesAgo}&end=${now}&limit=500`);
      const data = await response.json();
      
      if ((data.logs && data.logs.length > 0) || (Array.isArray(data) && data.length > 0)) {
        const logsArray = data.logs || data;
        // Group logs by type
        const groupedLogs = {
          server: [],
          frontend: [],
          trade: [],
          redis: [],
          errors: []
        };
        
        logsArray.forEach(log => {
          const service = (log.service || '').toLowerCase();
          const message = (log.message || '').toLowerCase();
          const level = (log.level || '').toLowerCase();
          
          // Categorize logs
          if (level === 'error') {
            groupedLogs.errors.push({...log, logType: 'error'});
          }
          if (service.includes('trade') || message.includes('trade') || 
              message.includes('position') || message.includes('order')) {
            groupedLogs.trade.push({...log, logType: 'trade'});
          }
          if (service.includes('redis')) {
            groupedLogs.redis.push({...log, logType: 'redis'});
          }
          if (service.includes('frontend')) {
            groupedLogs.frontend.push({...log, logType: 'frontend'});
          }
          groupedLogs.server.push({...log, logType: 'server'});
        });
        
        setLogs(groupedLogs);
      } else {
        // Fallback to recent logs
        const recentResponse = await fetch('/api/logs/recent?limit=100');
        const recentData = await recentResponse.json();
        setLogs(recentData);
      }
    } catch (error) {
      console.error('Error fetching logs:', error);
      // Fallback to recent logs on error
      try {
        const response = await fetch('/api/logs/recent');
        const data = await response.json();
        setLogs(data);
      } catch (fallbackError) {
        console.error('Error fetching fallback logs:', fallbackError);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLogStats = async () => {
    try {
      const response = await fetch('/api/logs/stats');
      const stats = await response.json();
      setLogStats(stats);
    } catch (error) {
      console.error('Error fetching log stats:', error);
    }
  };

  const searchLogs = async () => {
    if (!searchQuery.trim()) {
      fetchLogs();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/logs/search?q=${encodeURIComponent(searchQuery)}&types=${selectedLogType}`);
      const data = await response.json();
      setLogs(data);
    } catch (error) {
      console.error('Error searching logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const exportLogs = () => {
    const allLogs = Object.values(logs).flat();
    const csvContent = [
      'Timestamp,Level,Service,Message,LogType',
      ...allLogs.map(log => 
        `"${new Date(log.timestamp).toISOString()}","${log.level}","${log.service}","${log.message.replace(/"/g, '""')}","${log.logType}"`
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trading-bot-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getLogLevelColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'error': return 'destructive';
      case 'warn': return 'secondary';
      case 'info': return 'default';
      case 'debug': return 'outline';
      default: return 'default';
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const filteredLogs = selectedLogType === 'all' 
    ? Object.values(logs).flat()
    : (logs[selectedLogType] || []);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Log Viewer
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <Input
                placeholder="Search logs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchLogs()}
              />
            </div>
            <Button onClick={searchLogs} disabled={isLoading}>
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            <Button onClick={fetchLogs} variant="outline" disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={exportLogs} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>

          <Tabs value={selectedLogType} onValueChange={setSelectedLogType}>
            <TabsList className="grid w-full grid-cols-7">
              <TabsTrigger value="analytics" className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Analytics
              </TabsTrigger>
              <TabsTrigger value="all">All Logs</TabsTrigger>
              <TabsTrigger value="server">Server ({logStats.server?.length || 0})</TabsTrigger>
              <TabsTrigger value="frontend">Frontend ({logStats.frontend?.length || 0})</TabsTrigger>
              <TabsTrigger value="trade">Trade ({logStats.trade?.length || 0})</TabsTrigger>
              <TabsTrigger value="redis">Redis ({logStats.redis?.length || 0})</TabsTrigger>
              <TabsTrigger value="errors">Errors ({logStats.errors?.length || 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="analytics" className="mt-4">
              <LogsAnalytics />
            </TabsContent>

            <TabsContent value="all" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {filteredLogs.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No logs found
                    </div>
                  ) : (
                    filteredLogs.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getLogLevelColor(log.level)}>
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">
                              {log.service}
                            </Badge>
                            <Badge variant="secondary">
                              {log.logType}
                            </Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm">
                          {log.message}
                        </div>
                        {log.metadata && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            <pre className="whitespace-pre-wrap">
                              {JSON.stringify(JSON.parse(log.metadata), null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="server" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {(logs.server || []).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No server logs found
                    </div>
                  ) : (
                    logs.server.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getLogLevelColor(log.level)}>
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">{log.service}</Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm">{log.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="frontend" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {(logs.frontend || []).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No frontend logs found
                    </div>
                  ) : (
                    logs.frontend.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getLogLevelColor(log.level)}>
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">{log.service}</Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm">{log.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="trade" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {(logs.trade || []).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No trade logs found
                    </div>
                  ) : (
                    logs.trade.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getLogLevelColor(log.level)}>
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">{log.service}</Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm">{log.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="redis" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {(logs.redis || []).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No Redis logs found
                    </div>
                  ) : (
                    logs.redis.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getLogLevelColor(log.level)}>
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">{log.service}</Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm">{log.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="errors" className="mt-4">
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {(logs.errors || []).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No errors found
                    </div>
                  ) : (
                    logs.errors.map((log, index) => (
                      <div
                        key={log.streamId || index}
                        className="p-3 border rounded-lg hover:bg-muted/50 transition-colors border-red-500"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="destructive">
                              {log.level?.toUpperCase()}
                            </Badge>
                            <Badge variant="outline">{log.service}</Badge>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-sm text-red-400">{log.message}</div>
                        {log.stack && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            <pre className="whitespace-pre-wrap">{log.stack}</pre>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default LogViewer;















