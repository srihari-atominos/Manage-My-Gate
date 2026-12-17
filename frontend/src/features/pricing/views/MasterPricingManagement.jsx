import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import PricingFormModal from '../components/PricingFormModal'
import { useMasterPricing } from '../hooks/useMasterPricing'
import Badge from '../../../components/common/Badge'
import { GST_RATE } from '../../../config/taxConfig.js'

const MasterPricingManagement = () => {
  const {
    items,
    loading,
    error,
    isModalOpen,
    editingItem,
    openModal,
    closeModal,
    handleSubmit,
    handleDisable,
    handleDelete,
  } = useMasterPricing()
  const [activeTab, setActiveTab] = useState('BASE_PLANS')

  const filteredItems = items.filter((item) => {
    if (activeTab === 'BASE_PLANS') {
      return item.type === 'BASE_PLAN' || !item.type // fallback for un-typed if any
    }
    if (activeTab === 'FEATURES') {
      return item.type === 'UNIT_ADDON' || item.type === 'FEATURE_ADDON'
    }
    return true
  })

  console.log('MasterPricingManagement rendered, isModalOpen:', isModalOpen)

  return (
    <section
      id="page-pricing"
      className="page"
      style={{ padding: '20px', backgroundColor: 'var(--nahom-surface-muted)', minHeight: '100vh' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 700,
              margin: '0 0 8px 0',
              color: 'var(--nahom-text)',
            }}
          >
            Master Pricing Catalog
          </h1>
          <div style={{ fontSize: '15px', color: 'var(--nahom-text-muted)' }}>
            Global pricing tiers, default free trial durations, and add-ons.
          </div>
        </div>
        <button
          className="btn primary"
          style={{
            borderRadius: '50px',
            padding: '10px 16px',
            fontWeight: '600',
            fontSize: '14px',
            backgroundColor: 'var(--nahom-primary)',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 4px 6px -1px rgba(214, 107, 50, 0.2)',
          }}
          onClick={() => {
            openModal(activeTab === 'FEATURES' ? { type: 'UNIT_ADDON' } : null)
          }}
        >
          <Plus size={15} aria-hidden="true" />{' '}
          {activeTab === 'FEATURES' ? 'Create Add-on' : 'Create Tier'}
        </button>
      </div>

      {error && <div className="alert error mb-4">{error}</div>}

      <div
        style={{
          display: 'flex',
          gap: '20px',
          borderBottom: '2px solid var(--nahom-border)',
          marginBottom: '20px',
        }}
      >
        <button
          onClick={() => setActiveTab('BASE_PLANS')}
          style={{
            padding: '12px 0',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            borderBottom:
              activeTab === 'BASE_PLANS' ? '2px solid #007BFF' : '2px solid transparent',
            fontWeight: activeTab === 'BASE_PLANS' ? '700' : '500',
            color: activeTab === 'BASE_PLANS' ? 'var(--nahom-primary)' : 'var(--nahom-text-muted)',
            marginBottom: '-2px',
            fontSize: '15px',
          }}
        >
          Master Pricing
        </button>
        <button
          onClick={() => setActiveTab('FEATURES')}
          style={{
            padding: '12px 0',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            borderBottom:
              activeTab === 'FEATURES' ? '2px solid var(--nahom-primary)' : '2px solid transparent',
            fontWeight: activeTab === 'FEATURES' ? '700' : '500',
            color: activeTab === 'FEATURES' ? 'var(--nahom-primary)' : 'var(--nahom-text-muted)',
            marginBottom: '-2px',
            fontSize: '15px',
          }}
        >
          Features Pricing
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 450px), 1fr))',
          gap: '16px',
        }}
      >
        {loading ? (
          <div>Loading...</div>
        ) : filteredItems.length === 0 ? (
          <div>No pricing configurations found for this category.</div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item._id}
              style={{
                backgroundColor: 'var(--nahom-surface)',
                border: '1px solid var(--nahom-border)',
                borderRadius: '16px',
                overflow: 'hidden',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
              }}
            >
              <div
                style={{
                  padding: '16px',
                  borderBottom: '1px solid var(--nahom-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h2
                    style={{
                      fontSize: '20px',
                      fontWeight: 700,
                      color: 'var(--nahom-text)',
                      margin: 0,
                    }}
                  >
                    {item.name || 'Unnamed Tier'}
                  </h2>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--nahom-text-muted)',
                      fontWeight: '600',
                    }}
                  >
                    {item.planCode ? `Code: ${item.planCode}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span
                    style={{
                      fontWeight: '700',
                      padding: '6px 10px',
                      fontSize: '11px',
                      borderRadius: '6px',
                      backgroundColor: 'var(--nahom-surface-muted)',
                      color: 'var(--nahom-text-muted)',
                    }}
                  >
                    {item.type ? item.type.replace('_', ' ') : 'BASE PLAN'}
                  </span>
                  <span
                    style={{
                      fontWeight: '700',
                      padding: '6px 10px',
                      fontSize: '11px',
                      borderRadius: '6px',
                      backgroundColor: 'var(--nahom-surface-muted)',
                      color: 'var(--nahom-text-muted)',
                    }}
                  >
                    {item.pricingModel || 'FLAT'}
                  </span>
                  <span
                    style={{
                      fontWeight: '700',
                      padding: '6px 14px',
                      fontSize: '12px',
                      textTransform: 'none',
                      borderRadius: '50px',
                      backgroundColor:
                        item.status === 'ACTIVE'
                          ? 'var(--nahom-success-light)'
                          : 'var(--nahom-error-light)',
                      color:
                        item.status === 'ACTIVE' ? 'var(--nahom-success)' : 'var(--nahom-error)',
                    }}
                  >
                    {item.status || 'UNKNOWN'}
                  </span>
                </div>
              </div>

              <div style={{ padding: '16px' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '16px',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: 'var(--nahom-text-muted)',
                        marginBottom: '6px',
                      }}
                    >
                      Base Price
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '4px',
                        marginBottom: '16px',
                      }}
                    >
                      <span
                        style={{ fontSize: '20px', fontWeight: 700, color: 'var(--nahom-text)' }}
                      >
                        {new Intl.NumberFormat('en-IN', {
                          style: 'currency',
                          currency: 'INR',
                          maximumFractionDigits: 0,
                        }).format(item.basePrice || 0)}
                      </span>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        / {item.billingInterval === 'ANNUAL' ? 'year' : 'month'}
                      </span>
                    </div>
                    <div style={{ marginBottom: '16px' }}>
                      <span
                        style={{
                          display: 'block',
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          fontWeight: '600',
                          textTransform: 'none',
                          marginBottom: '4px',
                        }}
                      >
                        Per Unit Rate
                      </span>
                      <span
                        style={{ color: 'var(--nahom-text)', fontWeight: '600', fontSize: '15px' }}
                      >
                        {item.unitPrice > 0
                          ? new Intl.NumberFormat('en-IN', {
                              style: 'currency',
                              currency: 'INR',
                              maximumFractionDigits: 0,
                            }).format(item.unitPrice) + ' / unit'
                          : 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span
                        style={{
                          display: 'block',
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          fontWeight: '600',
                          textTransform: 'none',
                          marginBottom: '4px',
                        }}
                      >
                        Setup Fee
                      </span>
                      <span
                        style={{ color: 'var(--nahom-text)', fontWeight: '600', fontSize: '15px' }}
                      >
                        {item.setupFee > 0
                          ? new Intl.NumberFormat('en-IN', {
                              style: 'currency',
                              currency: 'INR',
                              maximumFractionDigits: 0,
                            }).format(item.setupFee)
                          : 'Free'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: 'var(--nahom-text-muted)',
                        marginBottom: '6px',
                      }}
                    >
                      Max Agent Discount
                    </div>
                    <div
                      style={{ fontSize: '16px', fontWeight: '700', color: 'var(--nahom-text)' }}
                    >
                      {item.maxAgentDiscountPercent || 0}%
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div
                    style={{
                      fontSize: '13px',
                      color: 'var(--nahom-text-muted)',
                      marginBottom: '10px',
                    }}
                  >
                    Free Trial Duration
                  </div>
                  {item.freeTrialDuration > 0 ? (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        backgroundColor: 'var(--nahom-primary-tint)',
                        color: 'var(--nahom-primary)',
                        padding: '8px 16px',
                        borderRadius: '50px',
                        fontSize: '14px',
                        fontWeight: '700',
                      }}
                    >
                      <span style={{ marginRight: '8px', fontSize: '16px' }}></span>{' '}
                      {item.freeTrialDuration} Days Free Trial
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: '14px',
                        fontWeight: '600',
                        color: 'var(--nahom-text-muted)',
                      }}
                    >
                      No Free Trial
                    </div>
                  )}
                </div>

                {item.features && item.features.length > 0 && (
                  <div style={{ marginBottom: '20px' }}>
                    <div
                      style={{
                        fontSize: '13px',
                        color: 'var(--nahom-text-muted)',
                        marginBottom: '10px',
                      }}
                    >
                      Included Features
                    </div>
                    <ul style={{ padding: 0, margin: 0, listStyle: 'none' }}>
                      {item.features.map((feature, index) => (
                        <li
                          key={index}
                          style={{
                            fontSize: '14px',
                            color: 'var(--nahom-text)',
                            marginBottom: '8px',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <span
                            style={{
                              color: 'var(--nahom-success)',
                              marginRight: '10px',
                              fontWeight: 'bold',
                            }}
                          ></span>{' '}
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    style={{
                      fontWeight: '600',
                      color: 'var(--nahom-text)',
                      border: '1px solid var(--nahom-border)',
                      backgroundColor: 'var(--nahom-surface)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                    onClick={() => {
                      openModal(item)
                    }}
                  >
                    Edit Plan
                  </button>
                  <button
                    style={{
                      fontWeight: '600',
                      color: 'var(--nahom-error)',
                      border: '1px solid var(--nahom-error-line)',
                      backgroundColor: 'var(--nahom-error-light)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                    onClick={() => handleDisable(item)}
                  >
                    {item.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    style={{
                      fontWeight: '600',
                      color: '#fff',
                      border: 'none',
                      backgroundColor: 'var(--nahom-error)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Are you sure you want to delete this pricing tier? This action cannot be undone.',
                        )
                      ) {
                        handleDelete(item._id)
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <PricingFormModal
          isOpen={isModalOpen}
          onClose={closeModal}
          initialData={editingItem}
          onSubmit={handleSubmit}
        />
      )}
    </section>
  )
}

export default MasterPricingManagement
