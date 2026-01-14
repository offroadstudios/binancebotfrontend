import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Brain, Activity, Clock, AlertTriangle, CheckCircle, Zap } from 'lucide-react';

const RLIndicator = () => {
  const [rlStatus, setRlStatus] = useState(null);
  const [feedHealth, setFeedHealth] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Initial fetch
    fetchRlData();

    // Set up polling every 30 seconds
    const interval = setInterval(fetchRlData, 30000);

    return () => clearInterval(interval);
  }, []);

  const fetchRlData = async () => {
    try {
      // Fetch RL status
      const statusResponse = await fetch('/api/rl/status');
      let rlData = null;
      if (statusResponse.ok) {
        const statusResult = await statusResponse.json();
        if (statusResult.success && statusResult.data) {
          rlData = statusResult.data;
        }
      } else if (statusResponse.status === 503) {
        // Handle stale data - still parse it but show warning
        try {
          const statusResult = await statusResponse.json();
          if (statusResult.data) {
            rlData = statusResult.data;
            // Set error to show stale data warning
            setError(`Stale data: ${statusResult.message || 'Data is older than 5 minutes'}`);
          }
        } catch (parseErr) {
          // If parsing fails, rlData stays null
        }
      } else if (statusResponse.status === 404) {
        // No data available - service may not be running
        const errorResult = await statusResponse.json().catch(() => ({}));
        setError(errorResult.message || 'RL Position Manager may not be running');
      }

      // Fetch feed health statuses
      const feeds = ['mark_price', 'user_stream', 'funding', 'indicators', 'regime'];
      const feedHealthData = {};

      for (const feed of feeds) {
        try {
          const feedResponse = await fetch(`/api/redis/key/pm:feed:${feed}`);
          if (feedResponse.ok) {
            const feedResult = await feedResponse.json();
            if (feedResult.value && typeof feedResult.value === 'string') {
              feedHealthData[feed] = JSON.parse(feedResult.value);
            }
          }
        } catch (feedErr) {
          // Feed not available
          feedHealthData[feed] = { ok: false, error: 'unavailable' };
        }
      }

      setRlStatus(rlData);
      setFeedHealth(feedHealthData);
      // Only clear error if we got valid data, otherwise keep the error message
      if (rlData) {
        setError(null);
      }
      
      // Debug logging
      if (process.env.NODE_ENV === 'development') {
        console.log('[RLIndicator] Status update:', {
          hasRlStatus: !!rlData,
          running: rlData?.running,
          activePositions: rlData?.active_positions,
          feedHealth: Object.keys(feedHealthData).length,
          error: error
        });
      }
    } catch (err) {
      console.error('[RLIndicator] Error fetching RL data:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getFeedStatus = (feedName) => {
    const feed = feedHealth[feedName];
    if (!feed) return { status: 'unknown', color: 'gray' };

    if (feed.ok === false) {
      return { status: 'error', color: 'red' };
    }

    const age = feed.age_ms || 0;
    if (age > 10000) { // 10 seconds
      return { status: 'stale', color: 'yellow' };
    }

    return { status: 'ok', color: 'green' };
  };

  const getServiceStatus = () => {
    if (!rlStatus) return { status: 'unknown', color: 'gray', text: 'Unknown' };

    if (!rlStatus.running) {
      return { status: 'stopped', color: 'red', text: 'Stopped' };
    }

    // Check if feeds are healthy
    const criticalFeeds = ['mark_price', 'user_stream'];
    const criticalFeedStatuses = criticalFeeds.map(feed => getFeedStatus(feed));

    if (criticalFeedStatuses.some(s => s.status === 'error')) {
      return { status: 'degraded', color: 'yellow', text: 'Degraded' };
    }

    return { status: 'healthy', color: 'green', text: 'Active' };
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Brain className="w-4 h-4" />
            RL Position Manager
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded w-20 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-32"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const serviceStatus = getServiceStatus();

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Brain className="w-4 h-4" />
          RL Position Manager
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-3">
          <Badge
            className={`${
              serviceStatus.color === 'green' ? 'bg-green-500 hover:bg-green-600' :
              serviceStatus.color === 'yellow' ? 'bg-yellow-500 hover:bg-yellow-600' :
              'bg-red-500 hover:bg-red-600'
            } text-white`}
            variant="secondary"
          >
            {serviceStatus.text}
          </Badge>

          {rlStatus?.active_positions > 0 && (
            <div className="text-xs text-gray-600">
              {rlStatus.active_positions} position{rlStatus.active_positions !== 1 ? 's' : ''}
            </div>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
            <AlertTriangle className="w-3 h-3 inline mr-1" />
            {error}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
            <AlertTriangle className="w-3 h-3 inline mr-1" />
            {error}
          </div>
        )}

        {/* Feed Health Dots */}
        <div className="mb-3">
          <div className="text-xs text-gray-600 mb-1">Data Feeds</div>
          <div className="flex gap-1">
            {['mark_price', 'user_stream', 'funding', 'indicators', 'regime'].map((feed) => {
              const status = getFeedStatus(feed);
              return (
                <div
                  key={feed}
                  className={`w-2 h-2 rounded-full ${
                    status.color === 'green' ? 'bg-green-500' :
                    status.color === 'yellow' ? 'bg-yellow-500' :
                    'bg-red-500'
                  }`}
                  title={`${feed.replace('_', ' ')}: ${status.status}`}
                />
              );
            })}
          </div>
        </div>

        {rlStatus && (
          <div className="text-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Models:</span>
              <div className="flex gap-1">
                {rlStatus.models_loaded?.ppo && <Badge variant="outline" className="text-xs px-1">PPO</Badge>}
                {rlStatus.models_loaded?.sac && <Badge variant="outline" className="text-xs px-1">SAC</Badge>}
                {rlStatus.models_loaded?.dqn && <Badge variant="outline" className="text-xs px-1">DQN</Badge>}
              </div>
            </div>

            {rlStatus.last_decision && (
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Last decision:</span>
                <span className="text-xs">
                  {new Date(rlStatus.last_decision).toLocaleTimeString()}
                </span>
              </div>
            )}

            {rlStatus.commands_issued > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Commands issued:</span>
                <span className="text-xs font-medium">{rlStatus.commands_issued}</span>
              </div>
            )}
          </div>
        )}

        {/* Detailed View Dialog */}
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full mt-3">
              View Details
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Brain className="w-4 h-4" />
                RL Position Manager Details
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              {/* Service Status */}
              <div>
                <div className="text-sm text-gray-600 mb-2">Service Status</div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>Status: <Badge className={`${
                    serviceStatus.color === 'green' ? 'bg-green-500' :
                    serviceStatus.color === 'yellow' ? 'bg-yellow-500' :
                    'bg-red-500'
                  } text-white`}>{serviceStatus.text}</Badge></div>
                  <div>Active Positions: {rlStatus?.active_positions || 0}</div>
                </div>
              </div>

              {/* Models */}
              <div>
                <div className="text-sm text-gray-600 mb-2">Loaded Models</div>
                <div className="flex gap-1">
                  {rlStatus?.models_loaded?.ppo && <Badge variant="outline">PPO</Badge>}
                  {rlStatus?.models_loaded?.sac && <Badge variant="outline">SAC</Badge>}
                  {rlStatus?.models_loaded?.dqn && <Badge variant="outline">DQN</Badge>}
                  {!rlStatus?.models_loaded?.ppo && !rlStatus?.models_loaded?.sac && !rlStatus?.models_loaded?.dqn && (
                    <span className="text-sm text-gray-500">No models loaded</span>
                  )}
                </div>
              </div>

              {/* Feed Health Details */}
              <div>
                <div className="text-sm text-gray-600 mb-2">Data Feed Health</div>
                <div className="space-y-2">
                  {['mark_price', 'user_stream', 'funding', 'indicators', 'regime'].map((feed) => {
                    const status = getFeedStatus(feed);
                    const feedData = feedHealth[feed];
                    return (
                      <div key={feed} className="flex items-center justify-between text-sm">
                        <span className="capitalize">{feed.replace('_', ' ')}:</span>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${
                            status.color === 'green' ? 'bg-green-500' :
                            status.color === 'yellow' ? 'bg-yellow-500' :
                            'bg-red-500'
                          }`} />
                          <span className={`text-xs ${
                            status.color === 'green' ? 'text-green-600' :
                            status.color === 'yellow' ? 'text-yellow-600' :
                            'text-red-600'
                          }`}>
                            {feedData?.age_ms ? `${Math.round(feedData.age_ms / 1000)}s` : status.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Performance Stats */}
              {rlStatus && (
                <div>
                  <div className="text-sm text-gray-600 mb-2">Performance</div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>Commands Issued: {rlStatus.commands_issued || 0}</div>
                    {rlStatus.last_decision && (
                      <div>Last Decision: {new Date(rlStatus.last_decision).toLocaleTimeString()}</div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t">
                <div className="flex justify-between items-center">
                  <Button variant="outline" size="sm" onClick={fetchRlData}>
                    Refresh
                  </Button>
                  <div className="text-xs text-gray-500">
                    Last updated: {rlStatus ? new Date(rlStatus.last_update).toLocaleString() : 'Never'}
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default RLIndicator;