import { useEffect, useState } from 'react';
import { fetchDeliveryTracker, TrackerItem } from './api';

// ===== E-COMMERCE STYLE LAB GARMENT DELIVERY TRACKER =====

export default function LabDeliveryTracker() {
  const [fono, setFono] = useState('');
  const [headingSno, setHeadingSno] = useState('');
  const [items, setItems] = useState<TrackerItem[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadTracker() {
    setLoading(true);
    try {
      const data = await fetchDeliveryTracker(fono, headingSno);
      setItems(data.items);
    } catch (err: any) {
      window.alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = 'LAB DELIVERY TRACKER';
    loadTracker();
  }, []);

  return (
    <div className="erp-card">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <h3 style={{ margin: 0, fontFamily: 'Verdana, sans-serif', color: '#1b4d2e' }}>
          LAB GARMENT DELIVERY TRACKER
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Filter FoNo..."
            value={fono}
            onChange={(e) => setFono(e.target.value)}
          />
          <input
            type="text"
            placeholder="Filter HeadingSno..."
            value={headingSno}
            onChange={(e) => setHeadingSno(e.target.value)}
          />
          <button type="button" onClick={loadTracker}>
            {loading ? 'Loading...' : 'Search'}
          </button>
        </div>
      </div>

      {items.length === 0 && !loading && (
        <div style={{ padding: 20, textAlign: 'center', color: '#64748b' }}>
          No Lab transfers found.
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items.map((item, cardIdx) => (
          <div
            key={`${item.headingSno}-${item.colourName || ''}-${item.sizeName || ''}-${cardIdx}`}
            style={{
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              padding: 12,
              backgroundColor: '#f8fafc',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 10,
                fontSize: 13,
              }}
            >
              <div>
                <b>HeadingSno:</b> {item.headingSno} &nbsp;|&nbsp; <b>FoNo:</b> {item.foNo}
                {item.colourName ? (
                  <>
                    {' '}
                    &nbsp;|&nbsp; <b>Colour:</b> {item.colourName}
                  </>
                ) : null}
                {item.sizeName ? (
                  <>
                    {' '}
                    &nbsp;|&nbsp; <b>Size:</b> {item.sizeName}
                  </>
                ) : null}
                &nbsp;|&nbsp; <b>Unit:</b> {item.unitName}
              </div>
              <div>
                <b>Qty:</b> {item.qty}
              </div>
            </div>

            {/* 5-step horizontal e-commerce tracker */}
            <div style={{ overflowX: 'auto' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  minWidth: 650,
                }}
              >
                {item.steps.map((step, idx) => (
                  <div key={step.label} style={{ flex: 1, textAlign: 'center', position: 'relative' }}>
                    {idx > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 12,
                          left: '-50%',
                          width: '100%',
                          height: 3,
                          backgroundColor: step.done ? '#199a3d' : '#cbd5e1',
                          zIndex: 0,
                        }}
                      />
                    )}
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        margin: '0 auto 6px',
                        lineHeight: '26px',
                        fontWeight: 'bold',
                        fontSize: 12,
                        color: step.done ? '#ffffff' : '#64748b',
                        backgroundColor: step.done ? '#199a3d' : '#e2e8f0',
                        position: 'relative',
                        zIndex: 1,
                      }}
                    >
                      {step.done ? '✓' : idx + 1}
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 'bold', color: step.done ? '#14532d' : '#475569' }}>
                      {step.label}
                    </div>
                    <div style={{ fontSize: 11, color: '#334155', marginTop: 2 }}>{step.detail}</div>
                    {step.date && (
                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 1 }}>{step.date}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
