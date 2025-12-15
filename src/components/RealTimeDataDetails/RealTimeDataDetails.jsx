import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatPercentage, formatNumber } from '../../utils/formatters';

const RealTimeDataDetails = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');

  // Fetch symbol count (lightweight query)
  const { data: symbolCountData } = useQuery({
    queryKey: ['realtime-data-symbol-count'],
    queryFn: async () => {
      const keysResponse = await fetch(`/api/redis/keys?pattern=${encodeURIComponent('coin:data:*')}&limit=10000`);
      if (!keysResponse.ok) return { total: 0, symbols: [] };
      const keysData = await keysResponse.json();
      const allSymbols = (keysData.keys || [])
        .map(keyInfo => {
          const key = keyInfo.key || keyInfo;
          return typeof key === 'string' ? key.split(':').pop() : null;
        })
        .filter(Boolean);
      return { total: allSymbols.length, symbols: allSymbols };
    },
    refetchInterval: 10000, // Refresh count every 10 seconds
  });

  // Fetch all real-time data (but only first 200 to avoid overload)
  const { data: allSymbolsData, isLoading: isLoadingAll } = useQuery({
    queryKey: ['realtime-data-all-symbols'],
    queryFn: async () => {
      // Use symbols from count query if available, otherwise fetch
      const symbols = symbolCountData?.symbols || [];
      
      // CRITICAL: Only fetch data for first 200 symbols to avoid frontend overload
      const limitedSymbols = symbols.slice(0, 200);
      
      // Fetch data for symbols in parallel (batch)
      const batchSize = 50;
      const allData = [];
      
      for (let i = 0; i < limitedSymbols.length; i += batchSize) {
        const batch = limitedSymbols.slice(i, i + batchSize);
        const batchPromises = batch.map(async (symbol) => {
          try {
            const key = `coin:data:${symbol}`;
            const hashResponse = await fetch(`/api/redis/key/${encodeURIComponent(key)}`);
            if (hashResponse.ok) {
              const hashData = await hashResponse.json();
              const data = hashData.value || {};
              
              const timestamp = data.timestamp || data.timestamp_ms;
              let parsedTimestamp = typeof timestamp === 'string' ? parseInt(timestamp) : timestamp;
              if (parsedTimestamp && parsedTimestamp < 1e12) {
                parsedTimestamp = parsedTimestamp * 1000;
              }
              const age = parsedTimestamp ? (Date.now() - parsedTimestamp) / 1000 : null;
              
              return {
                symbol,
                price: parseFloat(data.price || 0),
                volume: parseFloat(data.volume || 0),
                priceChange: parseFloat(data.priceChange || data.priceChangePercent || 0),
                priceChangePercent: parseFloat(data.priceChangePercent || 0),
                high: parseFloat(data.high || 0),
                low: parseFloat(data.low || 0),
                timestamp: parsedTimestamp,
                age,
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
    enabled: !!symbolCountData, // Only fetch when we have symbol count
    refetchInterval: 10000, // Refresh every 10 seconds (less frequent)
  });

  // Filter and sort data
  const filteredData = useMemo(() => {
    let filtered = (allSymbolsData || []).filter(item =>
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
            aVal = a.price || 0;
            bVal = b.price || 0;
            break;
          case 'change':
            aVal = a.priceChangePercent || 0;
            bVal = b.priceChangePercent || 0;
            break;
          case 'volume':
            aVal = a.volume || 0;
            bVal = b.volume || 0;
            break;
          case 'high':
            aVal = a.high || 0;
            bVal = b.high || 0;
            break;
          case 'low':
            aVal = a.low || 0;
            bVal = b.low || 0;
            break;
          case 'age':
            aVal = a.age || Infinity;
            bVal = b.age || Infinity;
            break;
          default:
            return 0;
        }
        
        if (aVal == null) aVal = sortDirection === 'asc' ? Infinity : -Infinity;
        if (bVal == null) bVal = sortDirection === 'asc' ? Infinity : -Infinity;
        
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
  }, [allSymbolsData, searchQuery, sortColumn, sortDirection]);
  
  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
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

  const formatAge = (age) => {
    if (typeof age !== 'number' || !Number.isFinite(age)) return 'N/A';
    if (age < 60) return <span className="text-green-400">{Math.round(age)}s</span>;
    if (age < 300) return <span className="text-yellow-400">{Math.round(age / 60)}m</span>;
    return <span className="text-red-400">{Math.round(age / 3600)}h</span>;
  };

  return (
    <div className="h-full flex flex-col bg-black text-hacker-green font-mono">
      <h3 className="text-lg font-bold text-hacker-green mb-4 p-4 border-b border-hacker-green/30">
        📊 Real-time Market Data
      </h3>

      <div className="flex-grow overflow-y-auto p-4 space-y-4">
        {/* Search */}
        <div className="mb-4">
          <input
            type="text"
            placeholder={`Search ${allSymbolsData?.length || 0} symbols...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full p-2 bg-gray-800 border border-hacker-green rounded text-white"
          />
        </div>

        {isLoadingAll ? (
          <div className="text-center text-gray-400 p-8">Loading real-time data...</div>
        ) : filteredData.length === 0 ? (
          <div className="text-center text-gray-400 p-8">No symbols found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-hacker-green/30">
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('symbol')}
                  >
                    Symbol <SortIcon column="symbol" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('price')}
                  >
                    Price <SortIcon column="price" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('change')}
                  >
                    24h Change % <SortIcon column="change" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('volume')}
                  >
                    Volume <SortIcon column="volume" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('high')}
                  >
                    High <SortIcon column="high" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('low')}
                  >
                    Low <SortIcon column="low" />
                  </th>
                  <th 
                    className="text-left p-2 text-hacker-green font-bold cursor-pointer hover:bg-gray-800/50 select-none"
                    onClick={() => handleSort('age')}
                  >
                    Last Updated <SortIcon column="age" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item) => (
                  <tr
                    key={item.symbol}
                    className="border-b border-hacker-green/10 hover:bg-gray-800/50"
                  >
                    <td className="p-2 font-bold">{item.symbol}</td>
                    <td className="p-2">{formatCurrency(item.price)}</td>
                    <td className={`p-2 ${item.priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatPercentage(item.priceChangePercent / 100)}
                    </td>
                    <td className="p-2">{formatNumber(item.volume, 0)}</td>
                    <td className="p-2">{formatCurrency(item.high)}</td>
                    <td className="p-2">{formatCurrency(item.low)}</td>
                    <td className="p-2">{formatAge(item.age)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RealTimeDataDetails;

