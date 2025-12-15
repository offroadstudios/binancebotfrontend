import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatPercentage, formatNumber } from '../../utils/formatters';

const HistoricalDataDetails = () => {
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'detail'
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc'); // 'asc' or 'desc'

  // Fetch all symbols with historical data
  const { data: allSymbolsData, isLoading: isLoadingAll } = useQuery({
    queryKey: ['historical-data-all-symbols'],
    queryFn: async () => {
      // Get all coin:history:* keys (but only process first 200 to avoid overload)
      const keysResponse = await fetch(`/api/redis/keys?pattern=${encodeURIComponent('coin:history:*')}&limit=10000`);
      if (!keysResponse.ok) throw new Error('Failed to fetch symbols');
      const keysData = await keysResponse.json();
      
      // Extract symbols
      const allSymbols = (keysData.keys || [])
        .map(keyInfo => {
          const key = keyInfo.key || keyInfo;
          return typeof key === 'string' ? key.split(':').pop() : null;
        })
        .filter(Boolean);
      
      // CRITICAL: Only fetch data for first 200 symbols to avoid frontend overload
      const symbols = allSymbols.slice(0, 200);
      
      // Fetch data for symbols in parallel (batch)
      const batchSize = 50;
      const allData = [];
      
      for (let i = 0; i < symbols.length; i += batchSize) {
        const batch = symbols.slice(i, i + batchSize);
        const batchPromises = batch.map(async (symbol) => {
          try {
            // Get stream length, latest entry, and enough entries for 4 min/1 hr calculations
            const historyResponse = await fetch(`/api/redis/history/${symbol}?limit=100`);
            if (historyResponse.ok) {
              const historyData = await historyResponse.json();
              
              // Get real-time price data
              let priceData = {};
              try {
                const priceResponse = await fetch(`/api/redis/key/${encodeURIComponent(`coin:data:${symbol}`)}`);
                if (priceResponse.ok) {
                  const priceHashData = await priceResponse.json();
                  priceData = priceHashData.value || {};
                }
              } catch (error) {
                // Price data not available
              }
              
              const latestEntry = historyData.entries && historyData.entries.length > 0 ? historyData.entries[0] : null;
              const timestamp = latestEntry ? parseInt(latestEntry.timestamp || 0) : null;
              const age = timestamp ? (Date.now() - timestamp) / 1000 : null;
              
              // Calculate 4 min and 1 hr change from historical entries
              let change4min = null;
              let change1hr = null;
              const currentPrice = parseFloat(priceData.price || latestEntry?.price || 0);
              
              if (historyData.entries && historyData.entries.length > 0 && currentPrice > 0) {
                const now = Date.now();
                const fourMinutesAgo = now - (4 * 60 * 1000);
                const oneHourAgo = now - (60 * 60 * 1000);
                
                // Find closest entry to 4 minutes ago
                let closest4min = null;
                let closest1hr = null;
                let minDiff4min = Infinity;
                let minDiff1hr = Infinity;
                
                historyData.entries.forEach(entry => {
                  const entryTs = parseInt(entry.timestamp || 0);
                  if (entryTs > 0) {
                    const diff4min = Math.abs(entryTs - fourMinutesAgo);
                    const diff1hr = Math.abs(entryTs - oneHourAgo);
                    
                    if (diff4min < minDiff4min) {
                      minDiff4min = diff4min;
                      closest4min = entry;
                    }
                    if (diff1hr < minDiff1hr) {
                      minDiff1hr = diff1hr;
                      closest1hr = entry;
                    }
                  }
                });
                
                if (closest4min) {
                  const price4min = parseFloat(closest4min.price || 0);
                  if (price4min > 0) {
                    change4min = ((currentPrice - price4min) / price4min) * 100;
                  }
                }
                
                if (closest1hr) {
                  const price1hr = parseFloat(closest1hr.price || 0);
                  if (price1hr > 0) {
                    change1hr = ((currentPrice - price1hr) / price1hr) * 100;
                  }
                }
              }
              
              return {
                symbol,
                totalEntries: historyData.total || 0,
                latestEntry,
                priceData,
                timestamp,
                age,
                change4min,
                change1hr,
              };
            }
          } catch (error) {
            console.error(`Error fetching ${symbol}:`, error);
          }
          return null;
        });
        
        const batchResults = await Promise.all(batchPromises);
        allData.push(...batchResults.filter(Boolean));
      }
      
      return allData;
    },
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Fetch detailed historical data for selected symbol
  const { data: symbolHistoryData, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['historical-data-detail', selectedSymbol],
    queryFn: async () => {
      if (!selectedSymbol) return null;
      
      // Fetch enough entries to calculate 4 min and 1 hr changes (need at least 60 entries for 1 hour)
      const historyResponse = await fetch(`/api/redis/history/${selectedSymbol}?limit=1000`);
      if (!historyResponse.ok) return null;
      
      const historyData = await historyResponse.json();
      
      // Get real-time price data
      let priceData = {};
      try {
        const priceResponse = await fetch(`/api/redis/key/${encodeURIComponent(`coin:data:${selectedSymbol}`)}`);
        if (priceResponse.ok) {
          const priceHashData = await priceResponse.json();
          priceData = priceHashData.value || {};
        }
      } catch (error) {
        // Price data not available
      }
      
      return {
        symbol: selectedSymbol,
        entries: historyData.entries || [],
        total: historyData.total || 0,
        priceData,
        change4min,
        change1hr,
      };
    },
    enabled: !!selectedSymbol && viewMode === 'detail',
    refetchInterval: 5000,
  });

  const allData = allSymbolsData || [];
  
  // Filter and sort data based on search
  const filteredData = useMemo(() => {
    let filtered = allData.filter(item =>
      item.symbol.toLowerCase().includes(searchQuery.toLowerCase())
    );
    
    // Apply sorting
    if (sortColumn) {
      filtered = [...filtered].sort((a, b) => {
        let aVal, bVal;
        
        switch (sortColumn) {
          case 'symbol':
            aVal = a.symbol;
            bVal = b.symbol;
            break;
          case 'price':
            aVal = parseFloat(a.priceData?.price || 0);
            bVal = parseFloat(b.priceData?.price || 0);
            break;
          case 'change24h':
            aVal = parseFloat(a.priceData?.priceChangePercent || 0);
            bVal = parseFloat(b.priceData?.priceChangePercent || 0);
            break;
          case 'change4m':
            aVal = a.change4min ?? Infinity;
            bVal = b.change4min ?? Infinity;
            break;
          case 'change1h':
            aVal = a.change1hr ?? Infinity;
            bVal = b.change1hr ?? Infinity;
            break;
          case 'volume':
            aVal = parseFloat(a.priceData?.volume || 0);
            bVal = parseFloat(b.priceData?.volume || 0);
            break;
          case 'entries':
            aVal = a.totalEntries || 0;
            bVal = b.totalEntries || 0;
            break;
          case 'latestEntry':
            aVal = parseFloat(a.latestEntry?.price || 0);
            bVal = parseFloat(b.latestEntry?.price || 0);
            break;
          case 'age':
            aVal = a.age ?? Infinity;
            bVal = b.age ?? Infinity;
            break;
          default:
            return 0;
        }
        
        // Handle null/undefined values
        if (aVal == null) aVal = sortDirection === 'asc' ? Infinity : -Infinity;
        if (bVal == null) bVal = sortDirection === 'asc' ? Infinity : -Infinity;
        
        // Compare values
        if (typeof aVal === 'string') {
          return sortDirection === 'asc' 
            ? aVal.localeCompare(bVal)
            : bVal.localeCompare(aVal);
        } else {
          return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
        }
      });
    }
    
    return filtered;
  }, [allData, searchQuery, sortColumn, sortDirection]);
  
  const handleSort = (column) => {
    if (sortColumn === column) {
      // Toggle direction if same column
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // New column, default to ascending
      setSortColumn(column);
      setSortDirection('asc');
    }
  };
  
  const SortIcon = ({ column }) => {
    if (sortColumn !== column) {
      return <span className="text-gray-500 ml-1">↕</span>;
    }
    return sortDirection === 'asc' 
      ? <span className="text-hacker-green ml-1">↑</span>
      : <span className="text-hacker-green ml-1">↓</span>;
  };

  // Format timestamp
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Unknown';
    const ts = typeof timestamp === 'string' ? parseInt(timestamp) : timestamp;
    const date = new Date(ts);
    return date.toLocaleString();
  };

  // Format age
  const formatAge = (age) => {
    if (typeof age !== 'number' || !Number.isFinite(age)) return 'Unknown';
    if (age < 60) return `${Math.round(age)}s`;
    if (age < 3600) return `${Math.round(age / 60)}m`;
    return `${Math.round(age / 3600)}h`;
  };

  // Format age for table (color-coded)
  const formatAgeForTable = (age) => {
    if (typeof age !== 'number' || !Number.isFinite(age)) return 'N/A';
    if (age < 60) return <span className="text-green-400">{Math.round(age)}s</span>;
    if (age < 300) return <span className="text-yellow-400">{Math.round(age / 60)}m</span>;
    return <span className="text-red-400">{Math.round(age / 3600)}h</span>;
  };

  const renderTableView = () => (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-hacker-green/30">
        <thead>
          <tr className="text-left text-xs font-bold text-hacker-green uppercase tracking-wider">
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('symbol')}
            >
              Symbol <SortIcon column="symbol" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('price')}
            >
              Current Price <SortIcon column="price" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('change24h')}
            >
              24h Change % <SortIcon column="change24h" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('change4m')}
            >
              4m Change % <SortIcon column="change4m" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('change1h')}
            >
              1h Change % <SortIcon column="change1h" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('volume')}
            >
              Total Volume <SortIcon column="volume" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('entries')}
            >
              History Entries <SortIcon column="entries" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('latestEntry')}
            >
              Latest Entry <SortIcon column="latestEntry" />
            </th>
            <th 
              className="px-2 py-2 cursor-pointer hover:bg-gray-800/50 select-none"
              onClick={() => handleSort('age')}
            >
              Last Updated <SortIcon column="age" />
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hacker-green/20">
          {filteredData.map((item) => (
            <tr
              key={item.symbol}
              className="hover:bg-gray-800 cursor-pointer text-sm"
              onClick={() => {
                setSelectedSymbol(item.symbol);
                setViewMode('detail');
              }}
            >
              <td className="px-2 py-2 font-bold text-white">{item.symbol}</td>
              <td className="px-2 py-2">{formatCurrency(parseFloat(item.priceData.price || 0))}</td>
              <td className={`px-2 py-2 ${parseFloat(item.priceData.priceChangePercent || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatPercentage(parseFloat(item.priceData.priceChangePercent || 0) / 100)}
              </td>
              <td className={`px-2 py-2 ${(item.change4min || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {item.change4min !== null ? formatPercentage(item.change4min / 100) : 'N/A'}
              </td>
              <td className={`px-2 py-2 ${(item.change1hr || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {item.change1hr !== null ? formatPercentage(item.change1hr / 100) : 'N/A'}
              </td>
              <td className="px-2 py-2">{formatNumber(parseFloat(item.priceData.volume || 0))}</td>
              <td className="px-2 py-2">{formatNumber(item.totalEntries)}</td>
              <td className="px-2 py-2">
                {item.latestEntry ? (
                  <span className="text-gray-400">
                    {formatCurrency(parseFloat(item.latestEntry.price || 0))}
                  </span>
                ) : (
                  <span className="text-gray-500">N/A</span>
                )}
              </td>
              <td className="px-2 py-2">{formatAgeForTable(item.age)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderDetailView = () => {
    if (!symbolHistoryData) {
      return (
        <div className="text-center text-gray-400 p-8">
          {isLoadingDetail ? 'Loading historical data...' : 'No historical data available'}
        </div>
      );
    }

    const { entries, total, priceData } = symbolHistoryData;

    return (
      <div className="space-y-4">
        {/* Summary */}
        <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
          <h4 className="text-hacker-green font-bold text-base mb-3">📊 Historical Data Summary</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
            <div>
              <span className="text-gray-400">Symbol:</span>{' '}
              <span className="font-bold text-white">{selectedSymbol}</span>
            </div>
            <div>
              <span className="text-gray-400">Total Entries:</span>{' '}
              <span className="font-bold">{formatNumber(total)}</span>
            </div>
            <div>
              <span className="text-gray-400">Current Price:</span>{' '}
              <span className="font-bold text-yellow-400">
                {formatCurrency(parseFloat(priceData.price || 0))}
              </span>
            </div>
            <div>
              <span className="text-gray-400">24h Change:</span>{' '}
              <span className={`font-bold ${parseFloat(priceData.priceChangePercent || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatPercentage(parseFloat(priceData.priceChangePercent || 0) / 100)}
              </span>
            </div>
            <div>
              <span className="text-gray-400">4m Change:</span>{' '}
              <span className={`font-bold ${(symbolHistoryData.change4min || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {symbolHistoryData.change4min !== null ? formatPercentage(symbolHistoryData.change4min / 100) : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-gray-400">1h Change:</span>{' '}
              <span className={`font-bold ${(symbolHistoryData.change1hr || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {symbolHistoryData.change1hr !== null ? formatPercentage(symbolHistoryData.change1hr / 100) : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Historical Data Table */}
        <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
          <h4 className="text-hacker-green font-bold text-base mb-3">📈 Historical Price Data (Last 1000 entries)</h4>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="min-w-full divide-y divide-hacker-green/30 text-xs">
              <thead className="sticky top-0 bg-black">
                <tr className="text-left font-bold text-hacker-green">
                  <th className="px-2 py-2">Time</th>
                  <th className="px-2 py-2">Price</th>
                  <th className="px-2 py-2">Volume</th>
                  <th className="px-2 py-2">Change</th>
                  <th className="px-2 py-2">Change %</th>
                  <th className="px-2 py-2">High</th>
                  <th className="px-2 py-2">Low</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hacker-green/20">
                {entries.map((entry, idx) => {
                  const timestamp = parseInt(entry.timestamp || 0);
                  const price = parseFloat(entry.price || 0);
                  const volume = parseFloat(entry.volume || 0);
                  const priceChange = parseFloat(entry.priceChange || 0);
                  const priceChangePercent = parseFloat(entry.priceChangePercent || 0);
                  const high = parseFloat(entry.high || 0);
                  const low = parseFloat(entry.low || 0);
                  
                  return (
                    <tr key={entry.id || idx} className="hover:bg-gray-800">
                      <td className="px-2 py-1 text-gray-400">
                        {timestamp ? new Date(timestamp).toLocaleString() : 'N/A'}
                      </td>
                      <td className="px-2 py-1 font-bold">{formatCurrency(price)}</td>
                      <td className="px-2 py-1">{formatNumber(volume)}</td>
                      <td className={`px-2 py-1 ${priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {formatCurrency(priceChange)}
                      </td>
                      <td className={`px-2 py-1 ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {formatPercentage(priceChangePercent / 100)}
                      </td>
                      <td className="px-2 py-1">{formatCurrency(high)}</td>
                      <td className="px-2 py-1">{formatCurrency(low)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-black text-hacker-green font-mono">
      <h3 className="text-lg font-bold text-hacker-green mb-4 p-4 border-b border-hacker-green/30">
        📊 Historical Data Analysis
      </h3>

      <div className="flex-grow overflow-y-auto p-4 space-y-4">
        {/* View Mode Toggle */}
        <div className="flex justify-end mb-4">
          <button
            onClick={() => setViewMode(viewMode === 'table' ? 'detail' : 'table')}
            className="px-4 py-2 bg-hacker-green text-black rounded-md text-sm font-bold hover:bg-green-400 transition-colors"
          >
            {viewMode === 'table' ? 'Switch to Detail View' : 'Switch to Table View'}
          </button>
        </div>

        {/* Search Bar */}
        <div className="space-y-2 mb-4">
          <label htmlFor="symbol-search" className="block text-sm font-bold">
            Search Symbol ({filteredData.length} matches):
          </label>
          <input
            id="symbol-search"
            type="text"
            placeholder={`Type to search ${allData.length || 0} symbols...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full p-2 bg-gray-800 border border-hacker-green rounded text-white"
          />
        </div>

        {isLoadingAll ? (
          <div className="text-hacker-green text-center p-4">Loading all symbols data...</div>
        ) : (
          <>
            {viewMode === 'table' && (
              filteredData.length > 0 ? renderTableView() : (
                <div className="text-yellow-400 text-center p-4">
                  No historical data found.
                </div>
              )
            )}
            {viewMode === 'detail' && (
              selectedSymbol ? renderDetailView() : (
                <div className="text-center text-gray-400 p-8">
                  Select a symbol from the table or search above to view detailed historical data.
                </div>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default HistoricalDataDetails;

