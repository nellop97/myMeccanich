// src/screens/user/ExpenseTrackerScreen.tsx
import React, { useState, useMemo } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TouchableOpacity, StyleSheet,
  StatusBar, FlatList, Modal, ActivityIndicator,
} from 'react-native';
import {
  ArrowLeft, DollarSign, TrendingUp, TrendingDown, Car, Filter, Plus,
  PieChart, FileText, Fuel, Wrench, Shield, Navigation, CreditCard,
} from 'lucide-react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useStore } from '../../store';
import { useExpenses } from '../../hooks/useExpenses';
import { EXPENSE_CATEGORY_IDS, calculateExpenseStats, type ExpenseCategoryId, type NormalizedExpense } from '../../utils/expenseData';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { LinearGradient } from 'expo-linear-gradient';

const CATEGORY_DETAILS = {
  fuel: { name: 'Carburante', icon: Fuel, color: '#b45309' },
  maintenance: { name: 'Manutenzione', icon: Wrench, color: '#2563eb' },
  insurance: { name: 'Assicurazione', icon: Shield, color: '#047857' },
  parking: { name: 'Parcheggio', icon: Car, color: '#7c3aed' },
  toll: { name: 'Pedaggi', icon: Navigation, color: '#dc2626' },
  washing: { name: 'Lavaggio', icon: Car, color: '#2563eb' },
  fines: { name: 'Multe', icon: FileText, color: '#dc2626' },
  accessories: { name: 'Accessori', icon: Wrench, color: '#047857' },
  registration: { name: 'Bollo/Tasse', icon: FileText, color: '#b45309' },
  other: { name: 'Altro', icon: CreditCard, color: '#64748b' },
} as const;

interface ExpenseCategory {
  id: ExpenseCategoryId;
  name: string;
  icon: typeof CreditCard;
  color: string;
  total: number;
  percentage: number;
}

const ExpenseTrackerScreen = () => {
  const navigation = useNavigation();
  const { darkMode } = useStore();
  const route = useRoute<RouteProp<RootStackParamList, 'ExpenseTracker' | 'CarExpenses'>>();
  const { vehicles: cars, expenses: storedExpenses, status, excludedCount, reload } = useExpenses();
  const isVehicleScreen = route.name === 'CarExpenses';
  const fixedVehicle = isVehicleScreen ? route.params?.carId : undefined;
  
  const [selectedPeriod, setSelectedPeriod] = useState<'month' | 'year' | 'all'>('month');
  const [selectedCar, setSelectedCar] = useState<string | null>(route.params?.carId ?? null);
  const vehicleFilter = fixedVehicle ?? selectedCar;
  const [choosingExpenseVehicle, setChoosingExpenseVehicle] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'stats'>('stats');

  const theme = {
    background: darkMode ? '#111827' : '#f3f4f6',
    cardBackground: darkMode ? '#1f2937' : '#ffffff',
    text: darkMode ? '#ffffff' : '#000000',
    textSecondary: darkMode ? '#9ca3af' : '#6b7280',
    border: darkMode ? '#374151' : '#e5e7eb',
    accent: '#2563eb',
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    fuel: '#f59e0b',
    maintenance: '#3b82f6',
    insurance: '#10b981',
    parking: '#8b5cf6',
    toll: '#ef4444',
    other: '#6b7280',
  };

  const expenseStats = useMemo(() => {
    const stats = calculateExpenseStats(storedExpenses, vehicleFilter, selectedPeriod);
    const categories: ExpenseCategory[] = EXPENSE_CATEGORY_IDS.map(id => ({
      id,
      ...CATEGORY_DETAILS[id],
      total: stats.categoryTotals[id],
      percentage: stats.totalCents > 0 ? stats.categoryTotals[id] / stats.totalCents * 100 : 0,
    })).sort((a, b) => b.total - a.total);

    return { ...stats, categories };
  }, [storedExpenses, vehicleFilter, selectedPeriod]);

  const formatCurrency = (cents: number) =>
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(cents / 100);

  const formatDate = (date: Date) => date.toLocaleDateString('it-IT', {
    day: '2-digit', month: 'short', year: 'numeric',
  });

  const vehicleName = (id: string) => {
    const car = cars.find(item => item.id === id);
    return car ? [car.make, car.model].filter(Boolean).join(' ') || 'Veicolo' : 'Veicolo non disponibile';
  };

  const addExpense = () => {
    const carId = vehicleFilter ?? (cars.length === 1 ? cars[0].id : null);
    if (carId && cars.some(car => car.id === carId)) {
      navigation.navigate('AddExpense', { carId });
    } else if (!isVehicleScreen && cars.length > 0) {
      setChoosingExpenseVehicle(true);
      setShowFilterModal(true);
    }
  };

  const canAdd = cars.length > 0 && (!isVehicleScreen || !!fixedVehicle && cars.some(car => car.id === fixedVehicle));
  const header = (showAdd: boolean) => (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}
        accessibilityRole="button" accessibilityLabel="Torna indietro">
        <ArrowLeft size={24} color={theme.text} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: theme.text }]}>{isVehicleScreen ? 'Spese veicolo' : 'Gestione spese'}</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {fixedVehicle && status === 'ready' ? vehicleName(fixedVehicle) : 'Monitora le tue spese auto'}
        </Text>
      </View>
      {showAdd && canAdd && (
        <TouchableOpacity style={[styles.addButton, { backgroundColor: theme.accent }]}
          onPress={addExpense} accessibilityRole="button" accessibilityLabel="Aggiungi spesa">
          <Plus size={24} color="#ffffff" />
        </TouchableOpacity>
      )}
    </View>
  );

  const emptyExpenses = (
    <View style={styles.emptyState}>
      <DollarSign size={48} color={theme.textSecondary} />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>Nessuna spesa nel periodo</Text>
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        {isVehicleScreen ? 'Cambia periodo oppure registra una nuova spesa.' : 'Cambia il periodo o il veicolo, oppure registra una nuova spesa.'}
      </Text>
    </View>
  );

  const renderCategoryCard = (category: ExpenseCategory) => {
    const Icon = category.icon;
    
    return (
      <View key={category.id} style={[styles.categoryCard, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.categoryIcon, { backgroundColor: category.color + '20' }]}>
          <Icon size={24} color={category.color} />
        </View>
        
        <View style={styles.categoryInfo}>
          <Text style={[styles.categoryName, { color: theme.textSecondary }]}>
            {category.name}
          </Text>
          <Text style={[styles.categoryAmount, { color: theme.text }]}>
            {formatCurrency(category.total)}
          </Text>
        </View>
        
        <View style={styles.categoryPercentage}>
          <Text style={[styles.percentageText, { color: category.color }]}>
            {category.percentage.toFixed(1)}%
          </Text>
          <View style={[styles.percentageBar, { backgroundColor: theme.border }]}>
            <View 
              style={[
                styles.percentageFill, 
                { 
                  backgroundColor: category.color,
                  width: `${category.percentage}%`
                }
              ]} 
            />
          </View>
        </View>
      </View>
    );
  };

  const renderExpenseItem = ({ item }: { item: NormalizedExpense }) => {
    const categoryConfig = expenseStats.categories.find(cat => cat.id === item.category);
    const Icon = categoryConfig?.icon || CreditCard;
    const color = categoryConfig?.color || theme.textSecondary;
    
    const content = (
      <View style={[styles.expenseItem, { backgroundColor: theme.cardBackground }]}>
        <View style={[styles.expenseIcon, { backgroundColor: color + '20' }]}>
          <Icon size={20} color={color} />
        </View>
        
        <View style={styles.expenseInfo}>
          <Text style={[styles.expenseDescription, { color: theme.text }]}>
            {item.description}
          </Text>
          <Text style={[styles.expenseCar, { color: theme.textSecondary }]}>
            {vehicleName(item.vehicleId)} • {formatDate(item.date)}
          </Text>
        </View>
        
        <Text style={[styles.expenseAmount, { color: theme.text }]}>
          {formatCurrency(item.amountCents)}
        </Text>
      </View>
    );
    return isVehicleScreen ? content : (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Spese del veicolo: ${vehicleName(item.vehicleId)}`}
        onPress={() => navigation.navigate('CarExpenses', { carId: item.vehicleId })}
      >
        {content}
      </TouchableOpacity>
    );
  };

  if (status !== 'ready' || isVehicleScreen && !fixedVehicle) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        {header(false)}
        <View style={styles.emptyState}>
          {status === 'loading' && (!isVehicleScreen || fixedVehicle) ? (
            <>
              <ActivityIndicator size="large" color={theme.accent} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Caricamento spese...</Text>
            </>
          ) : (
            <>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {isVehicleScreen && !fixedVehicle ? 'Veicolo non specificato' :
                  status === 'signedOut' ? 'Accedi per visualizzare le spese' : 'Impossibile caricare le spese'}
              </Text>
              {status === 'error' && (
                <TouchableOpacity onPress={reload} style={styles.retryButton} accessibilityRole="button">
                  <Text style={{ color: theme.accent, fontWeight: '600' }}>Riprova</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar
        barStyle={darkMode ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      {header(true)}
      {excludedCount > 0 && (
        <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: theme.textSecondary }]}>
          Totali parziali: {excludedCount} spese con dati non validi escluse.
        </Text>
      )}

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {(['month', 'year', 'all'] as const).map(period => (
          <TouchableOpacity
            key={period}
            style={[
              styles.periodButton,
              selectedPeriod === period && { backgroundColor: theme.accent }
            ]}
            onPress={() => setSelectedPeriod(period)}
            accessibilityRole="button" accessibilityState={{ selected: selectedPeriod === period }}
          >
            <Text style={[
              styles.periodButtonText,
              { color: selectedPeriod === period ? '#ffffff' : theme.textSecondary }
            ]}>
              {period === 'month' ? 'Mese' : period === 'year' ? 'Anno' : 'Tutto'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Total Summary Card */}
      <View style={[styles.summaryCard, { backgroundColor: theme.cardBackground }]}>
        <LinearGradient
          colors={[theme.accent, theme.accent + 'dd']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.summaryGradient}
        >
          <View style={styles.summaryContent}>
            <Text style={styles.summaryLabel}>Totale Spese</Text>
            <Text style={styles.summaryAmount}>
              {formatCurrency(expenseStats.totalCents)}
            </Text>
            <View style={styles.summaryStats}>
              {expenseStats.variation !== null && (
                <View style={styles.summaryStat}>
                  {expenseStats.variation >= 0 ? <TrendingUp size={16} color="#ffffff" /> : <TrendingDown size={16} color="#ffffff" />}
                  <Text style={styles.summaryStatText}>
                    {expenseStats.variation > 0 ? '+' : ''}{expenseStats.variation.toFixed(1)}% vs periodo prec.
                  </Text>
                </View>
              )}
              <View style={styles.summaryStat}>
                <Car size={16} color="#ffffff" />
                <Text style={styles.summaryStatText}>
                  {formatCurrency(expenseStats.averagePerVehicleCents)}/auto con spese
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Filter Bar */}
      <View style={styles.filterBar}>
        {isVehicleScreen ? <Text style={{ color: theme.textSecondary, flex: 1 }}>Veicolo selezionato</Text> : (
          <TouchableOpacity
            style={[styles.filterButton, { backgroundColor: theme.cardBackground }]}
            onPress={() => { setChoosingExpenseVehicle(false); setShowFilterModal(true); }}
            accessibilityRole="button" accessibilityLabel="Filtra per veicolo"
          >
            <Filter size={18} color={theme.text} />
            <Text style={[styles.filterButtonText, { color: theme.text }]}>
              {selectedCar ? vehicleName(selectedCar) : 'Tutti i veicoli'}
            </Text>
          </TouchableOpacity>
        )}
        
        <View style={styles.viewToggle}>
          <TouchableOpacity
            style={[
              styles.viewToggleButton,
              viewMode === 'stats' && { backgroundColor: theme.accent }
            ]}
            onPress={() => setViewMode('stats')}
            accessibilityRole="button" accessibilityLabel="Statistiche" accessibilityState={{ selected: viewMode === 'stats' }}
          >
            <PieChart size={18} color={viewMode === 'stats' ? '#ffffff' : theme.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.viewToggleButton,
              viewMode === 'list' && { backgroundColor: theme.accent }
            ]}
            onPress={() => setViewMode('list')}
            accessibilityRole="button" accessibilityLabel="Elenco spese" accessibilityState={{ selected: viewMode === 'list' }}
          >
            <FileText size={18} color={viewMode === 'list' ? '#ffffff' : theme.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {expenseStats.expenses.length === 0 ? emptyExpenses : viewMode === 'stats' ? (
        /* Statistics View */
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.categoriesSection}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Spese per Categoria
            </Text>
            {expenseStats.categories.filter(category => category.total > 0).map(renderCategoryCard)}
          </View>

          {/* Recent Expenses */}
          <View style={styles.recentSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Spese Recenti
              </Text>
              <TouchableOpacity onPress={() => setViewMode('list')}>
                <Text style={[styles.seeAllText, { color: theme.accent }]}>
                  Vedi tutte
                </Text>
              </TouchableOpacity>
            </View>
            {expenseStats.expenses.slice(0, 5).map(expense => (
              <View key={expense.id}>
                {renderExpenseItem({ item: expense })}
              </View>
            ))}
          </View>

        </ScrollView>
      ) : (
        /* List View */
        <FlatList
          data={expenseStats.expenses}
          renderItem={renderExpenseItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={emptyExpenses}
        />
      )}

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal && !isVehicleScreen}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowFilterModal(false)}
        >
          <View 
            style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {choosingExpenseVehicle ? 'Scegli il veicolo' : 'Filtra per veicolo'}
              </Text>
            </View>
            
            {!choosingExpenseVehicle && (
            <TouchableOpacity
              style={[
                styles.filterOption,
                !selectedCar && { backgroundColor: theme.accent + '20' }
              ]}
              onPress={() => {
                setSelectedCar(null);
                setShowFilterModal(false);
              }}
            >
              <Text style={[
                styles.filterOptionText,
                { color: !selectedCar ? theme.accent : theme.text }
              ]}>
                Tutti i veicoli
              </Text>
            </TouchableOpacity>
            
            )}
            {cars.map(car => (
              <TouchableOpacity
                key={car.id}
                style={[
                  styles.filterOption,
                  selectedCar === car.id && { backgroundColor: theme.accent + '20' }
                ]}
                onPress={() => {
                  setShowFilterModal(false);
                  if (choosingExpenseVehicle) navigation.navigate('AddExpense', { carId: car.id });
                  else setSelectedCar(car.id);
                }}
              >
                <Car size={20} color={selectedCar === car.id ? theme.accent : theme.textSecondary} />
                <Text style={[
                  styles.filterOptionText,
                  { color: selectedCar === car.id ? theme.accent : theme.text }
                ]}>
                  {vehicleName(car.id)}{car.licensePlate ? ` - ${car.licensePlate}` : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 48, height: 48, alignItems: 'center', justifyContent: 'center',
  },
  retryButton: {
    minHeight: 48, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center',
  },
  notice: { paddingHorizontal: 20, paddingTop: 12, fontSize: 14 },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  periodSelector: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  periodButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  summaryCard: {
    marginHorizontal: 20,
    marginVertical: 12,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  summaryGradient: {
    padding: 20,
  },
  summaryContent: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.8,
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginVertical: 8,
  },
  summaryStats: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 8,
  },
  summaryStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryStatText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  filterBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    elevation: 2,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 8,
    padding: 2,
  },
  viewToggleButton: {
    padding: 8,
    borderRadius: 6,
  },
  categoriesSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    elevation: 2,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryInfo: {
    flex: 1,
    marginLeft: 16,
  },
  categoryName: {
    fontSize: 14,
  },
  categoryAmount: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 2,
  },
  categoryPercentage: {
    alignItems: 'flex-end',
  },
  percentageText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  percentageBar: {
    width: 60,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  percentageFill: {
    height: '100%',
    borderRadius: 2,
  },
  recentSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  expenseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    elevation: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
  },
  expenseIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expenseInfo: {
    flex: 1,
    marginLeft: 12,
  },
  expenseDescription: {
    fontSize: 16,
    fontWeight: '500',
  },
  expenseCar: {
    fontSize: 12,
    marginTop: 2,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '600',
  },
  listContent: {
    padding: 20,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    textAlign: 'center',
    paddingHorizontal: 20,
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  filterOptionText: {
    fontSize: 16,
    flex: 1,
  },
});

export default ExpenseTrackerScreen;