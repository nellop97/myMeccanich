// src/navigation/AppNavigator.tsx
/**
 * AppNavigator - Navigator principale dell'applicazione
 * Gestisce la navigazione per Owner, Mechanic e Auth
 * Include nuove schermate Profile, EditProfile e Privacy
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMechanicTheme } from '../screens/mechanic/mechanicTheme';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { useStore } from '../store';
import { useAuthSync } from '../hooks/useAuthSync';

// ============================================
// AUTH SCREENS
// ============================================
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';

// ============================================
// USER (OWNER) SCREENS
// ============================================
import HomeScreen from '../screens/user/HomeScreen';
import SettingsScreen from '../screens/SettingsScreen';
import CarDetailScreen from '../screens/user/CarDetailScreen';
import AddVehicleScreen from '../screens/user/AddVehicleScreen';
import EditVehicleScreen from '../screens/user/EditVehicleScreen';
import { resolveVehicleRoute } from '../utils/vehicleEdit';
import VehicleListScreen from '../screens/user/VehicleListScreen';
import CarsListScreen from '../screens/user/CarsListScreen';
import MaintenanceHistoryScreen from '../screens/user/MaintenanceHistoryScreen';
import AddMaintenanceScreen from '../screens/user/AddMaintenanceScreen';
import MaintenanceDetailScreen from '../screens/user/MaintenanceDetailScreen';
import FuelTrackingScreen from '../screens/user/FuelTrackingScreen';
import ExpenseTrackerScreen from '../screens/user/ExpenseTrackerScreen';
import OwnershipTransferScreen from '../screens/user/OwnershipTransferScreen';
import AddFuelScreen from '../screens/user/AddFuelScreen';
import AddExpenseScreen from '../screens/user/AddExpenseScreen';
import RemindersListScreen from '../screens/user/RemindersListScreen';
import AddReminderScreen from '../screens/user/AddReminderScreen';
import ReminderDetailScreen from '../screens/user/ReminderDetailScreen';

// Vehicle View Request Screens
import RequestVehicleViewScreen from '../screens/user/RequestVehicleViewScreen';
import MyVehicleViewRequestsScreen from '../screens/user/MyVehicleViewRequestsScreen';
import ViewRequestsScreen from '../screens/user/ViewRequestsScreen';
import VehicleDataViewScreen from '../screens/user/VehicleDataViewScreen';

// Booking System Screens
import WorkshopSearchScreen from '../screens/user/WorkshopSearchScreen';
import BookingRequestScreen from '../screens/user/BookingRequestScreen';
import BookingsDashboardScreen from '../screens/user/BookingsDashboardScreen';
import BookingDetailScreen from '../screens/user/BookingDetailScreen';

// ============================================
// MECHANIC SCREENS
// ============================================
import MechanicDashboard from '../screens/mechanic/MechanicDashboard';
import AllCarsInWorkshopScreen from '../screens/mechanic/AllCarsInWorkshopScreen';
import RepairPartsManagementScreen from '../screens/mechanic/RepairPartsManagementScreen';
import MechanicCalendarScreen from '../screens/mechanic/MechanicCalendarScreen';
import NewAppointmentScreen from '../screens/mechanic/NewAppointmentScreen';
import CompleteInterventionScreen from '../screens/mechanic/CompleteInterventionScreen';
import MechanicBookingsScreen from '../screens/mechanic/MechanicBookingsScreen';
import MechanicProfileScreen from '../screens/mechanic/MechanicProfileScreen';
import InventoryScreen from '../screens/mechanic/InventoryScreen';
import InventoryItemFormScreen from '../screens/mechanic/InventoryItemFormScreen';
import InventoryItemDetailScreen from '../screens/mechanic/InventoryItemDetailScreen';
import PurchaseListScreen from '../screens/mechanic/PurchaseListScreen';

// Fatturazione
import InvoicingDashboardScreen from '../screens/mechanic/InvoicingDashboardScreen';
import CreateInvoiceScreen from '../screens/mechanic/CreateInvoiceScreen';

// Clienti
import CustomersListScreen from '../screens/mechanic/CustomersListScreen';
import AddCustomerScreen from '../screens/mechanic/AddCustomerScreen';
import CustomerDetailScreen from '../screens/mechanic/CustomerDetailScreen';

// ============================================
// COMMON SCREENS (Profile & Privacy)
// ============================================
import ProfileScreen from '../screens/ProfileScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import PrivacyScreen from '../screens/PrivacyScreen';

import { withUserLayout } from '../screens/user/UserLayout';

// ============================================
// TYPE DEFINITIONS
// ============================================
export type RootStackParamList = {
    // Auth
    Auth: undefined;
    Login: undefined;
    Register: undefined;
    ForgotPassword: undefined;

    // Common
    Profile: undefined;
    EditProfile: undefined;
    Privacy: undefined;
    Settings: undefined;

    // Owner/User
    Home: undefined;
    Main: undefined;

    // Vehicle Management
    AddVehicle: { vehicleId: string } | undefined;
    CarDetail: { carId: string };
    VehicleList: undefined;
    CarsList: undefined;
    OwnershipTransfer: { carId: string };

    // Maintenance
    MaintenanceHistory: { carId: string };
    AddMaintenance: { carId: string; vehicleId?: string; category?: string };
    EditMaintenance: { maintenanceId: string; carId: string };
    AddReminder: { carId?: string; reminderId?: string } | undefined;
    ReminderDetail: { reminderId: string; carId?: string };
    ExpenseDetail: { expenseId: string };
    ExpenseAnalytics: { carId: string };
    MaintenanceDetail: { maintenanceId: string; carId: string };

    // Fuel & Expenses
    FuelTracking: { carId: string };
    ExpenseTracker: { carId: string };
    CarExpenses: { carId: string };
    AddFuel: { carId: string };
    AddExpense: { carId: string };

    // Documents
    AddDocument: { carId?: string };

    // Reminders
    Reminders: undefined;

    // Vehicle View Requests
    RequestVehicleView: undefined;
    MyVehicleViewRequests: undefined;
    ViewRequests: undefined;
    VehicleDataView: { requestId: string };

    // Booking System
    WorkshopSearch: undefined;
    WorkshopDetail: { workshopId: string };
    BookingRequest: { workshopId: string };
    BookingsDashboard: undefined;
    BookingDetail: { bookingId: string };
    CreateQuote: { bookingId: string };

    // Mechanic
    HomeMechanic: undefined;
    MechanicBookings: undefined;
    MechanicBookingDetail: { bookingId: string };
    AllCarsInWorkshop: undefined;
    RepairPartsManagement: { carId: string; repairId: string };
    CompleteIntervention: { carId: string; repairId: string };
    NewAppointment: undefined;
    MechanicCalendar: undefined;
    MechanicProfile: undefined;

    // Inventory
    Inventory: undefined;
    InventoryItemForm:
        | { itemId?: string; name?: string; partNumber?: string; brand?: string }
        | undefined;
    InventoryItemDetail: { itemId: string; action?: 'load'; presetQuantity?: number };
    PurchaseList: undefined;

    // Invoicing
    InvoicingDashboard: undefined;
    CreateInvoice: {
        carId?: string;
        repairId?: string;
        customerId?: string;
        type?: 'customer' | 'supplier' | 'expense' | 'other';
    } | undefined;
    InvoiceDetail: { invoiceId: string };
    InvoicesList: undefined;
    InvoiceTemplates: undefined;
    InvoiceReports: undefined;

    // Customers
    CustomersList: undefined;
    AddCustomer: undefined;
    EditCustomer: { customerId: string };
    CustomerDetail: { customerId: string };
};

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace ReactNavigation {
        // eslint-disable-next-line @typescript-eslint/no-empty-object-type
        interface RootParamList extends RootStackParamList {}
    }
}

export type AuthStackParamList = {
    Login: undefined;
    Register: undefined;
    ForgotPassword: undefined;
};

// Fuori dai componenti, così il navigatore non le rimonta a ogni render
const VehicleListWithLayout = withUserLayout(VehicleListScreen, 'vehicles');
const RemindersWithLayout = withUserLayout(RemindersListScreen, 'reminders');
const ProfileWithLayout = withUserLayout(ProfileScreen, 'profile');

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();

// ============================================
// AUTH NAVIGATOR
// ============================================
function AuthNavigator() {
    return (
        <AuthStack.Navigator
            screenOptions={{
                headerShown: false,
                headerShadowVisible: false,
            }}
        >
            <AuthStack.Screen
                name="Login"
                component={LoginScreen}
                options={{
                    title: 'Accedi',
                    animation: 'fade',
                }}
            />
            <AuthStack.Screen
                name="Register"
                component={RegisterScreen}
                options={{
                    title: 'Registrati',
                    animation: 'slide_from_right',
                }}
            />
            <AuthStack.Screen
                name="ForgotPassword"
                component={ForgotPasswordScreen}
                options={{
                    title: 'Recupera Password',
                    animation: 'slide_from_right',
                }}
            />
        </AuthStack.Navigator>
    );
}

// ============================================
// FUNZIONALITÀ NON ANCORA DISPONIBILI
// ============================================
const unavailableFeatureTitles: Partial<Record<keyof RootStackParamList, string>> = {
    InvoiceDetail: 'Dettaglio fattura',
    InvoicesList: 'Elenco fatture',
    InvoiceTemplates: 'Template fatture',
    InvoiceReports: 'Report fatturazione',
    CreateQuote: 'Crea preventivo',
    AddDocument: 'Aggiungi documento',
    EditMaintenance: 'Modifica manutenzione',
    ExpenseDetail: 'Dettaglio spesa',
    ExpenseAnalytics: 'Analisi spese',
    WorkshopDetail: 'Dettaglio officina',
};

const PlaceholderScreen = ({ route, navigation }: any) => {
    const theme = useMechanicTheme();
    const isMechanic = useStore((state) => state.user?.isMechanic);
    const title = unavailableFeatureTitles[route.name as keyof RootStackParamList] ?? 'Funzionalità';

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
            <ScrollView contentContainerStyle={styles.placeholder}>
                <Text accessibilityRole="header" style={[styles.placeholderTitle, { color: theme.text }]}>
                    {title}
                </Text>
                <Text style={[styles.placeholderText, { color: theme.textSecondary }]}>
                    Questa funzionalità non è ancora disponibile.
                </Text>
                <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.placeholderBackButton, { backgroundColor: theme.primaryDark }]}
                    onPress={() => {
                        if (navigation.canGoBack()) navigation.goBack();
                        else navigation.navigate(isMechanic ? 'HomeMechanic' : 'Home');
                    }}
                >
                    <Text style={[styles.placeholderBackText, { color: theme.onPrimary }]}>Torna indietro</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
};

// Preserva l'entrata legacy CarDetail -> AddVehicle({ vehicleId }) senza
// riutilizzare il wizard di creazione, anche se i parametri sono malformati.
const GuardedAddVehicleScreen = ({ route }: NativeStackScreenProps<RootStackParamList, 'AddVehicle'>) => {
    const resolved = resolveVehicleRoute(route.params);
    if (resolved.mode === 'add') return <AddVehicleScreen />;
    const vehicleId = resolved.mode === 'edit' ? resolved.vehicleId : null;
    return <EditVehicleScreen key={vehicleId ?? 'invalid-vehicle'} vehicleId={vehicleId} />;
};

// ============================================
// MAIN APP NAVIGATOR
// ============================================
export default function AppNavigator() {
    // Usa useAuthSync per sincronizzare Firebase con lo store
    const { user, isAuthenticated, loading, isInitializing } = useAuthSync();

    const isMechanic = user?.isMechanic;

    console.log('📱 AppNavigator State:', {
        isAuthenticated,
        isInitializing,
        loading,
        isMechanic,
        userEmail: user?.email,
        userId: user?.id,
    });

    // Mostra loading durante l'inizializzazione
    if (isInitializing || loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3b82f6" />
                <Text style={styles.loadingText}>Caricamento...</Text>
            </View>
        );
    }

    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!isAuthenticated ? (
                // ============================================
                // AUTH FLOW (Non autenticato)
                // ============================================
                <Stack.Screen
                    name="Auth"
                    component={AuthNavigator}
                    options={{
                        headerShown: false,
                        animationTypeForReplace: 'pop',
                    }}
                />
            ) : isMechanic ? (
                // ============================================
                // MECHANIC FLOW (Meccanico)
                // ============================================
                <>
                    <Stack.Group>
                        {/* Dashboard Meccanico */}
                        <Stack.Screen
                            name="HomeMechanic"
                            component={MechanicDashboard}
                            options={{
                                title: 'Dashboard',
                                headerShown: false,
                            }}
                        />

                        {/* Workshop Management */}
                        <Stack.Screen
                            name="AllCarsInWorkshop"
                            component={AllCarsInWorkshopScreen}
                            options={{
                                title: 'Auto in Officina',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="RepairPartsManagement"
                            component={RepairPartsManagementScreen}
                            options={{
                                title: 'Gestione Ricambi',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="Inventory"
                            component={InventoryScreen}
                            options={{
                                title: 'Magazzino',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="InventoryItemForm"
                            component={InventoryItemFormScreen}
                            options={{
                                title: 'Scheda pezzo',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="InventoryItemDetail"
                            component={InventoryItemDetailScreen}
                            options={{
                                title: 'Dettaglio pezzo',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="PurchaseList"
                            component={PurchaseListScreen}
                            options={{
                                title: 'Da comprare',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="CompleteIntervention"
                            component={CompleteInterventionScreen}
                            options={{
                                title: 'Completa lavori',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="NewAppointment"
                            component={NewAppointmentScreen}
                            options={{
                                title: 'Nuovo Appuntamento',
                                headerShown: false,
                                presentation: 'modal',
                                animation: 'slide_from_bottom',
                            }}
                        />

                        <Stack.Screen
                            name="MechanicCalendar"
                            component={MechanicCalendarScreen}
                            options={{
                                title: 'Calendario',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="MechanicProfile"
                            component={MechanicProfileScreen}
                            options={{
                                title: 'Profilo Meccanico',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        {/* Car Detail (shared) */}
                        <Stack.Screen
                            name="CarDetail"
                            component={CarDetailScreen}
                            options={{
                                title: 'Dettaglio Veicolo',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        {/* Settings */}
                        <Stack.Screen
                            name="Settings"
                            component={SettingsScreen}
                            options={{
                                title: 'Impostazioni',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />
                    </Stack.Group>

                    {/* Invoicing - Fatturazione */}
                    <Stack.Group screenOptions={{ presentation: 'card' }}>
                        <Stack.Screen
                            name="InvoicingDashboard"
                            component={InvoicingDashboardScreen}
                            options={{
                                title: 'Fatturazione',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="CreateInvoice"
                            component={CreateInvoiceScreen}
                            options={{
                                title: 'Crea Fattura',
                                headerShown: false,
                                presentation: 'modal',
                                animation: 'slide_from_bottom',
                            }}
                        />

                        <Stack.Screen
                            name="InvoiceDetail"
                            component={PlaceholderScreen}
                            options={{
                                title: 'Dettaglio Fattura',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="InvoicesList"
                            component={PlaceholderScreen}
                            options={{
                                title: 'Tutte le Fatture',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="InvoiceTemplates"
                            component={PlaceholderScreen}
                            options={{
                                title: 'Template Fatture',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="InvoiceReports"
                            component={PlaceholderScreen}
                            options={{
                                title: 'Report Fatturazione',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />
                    </Stack.Group>

                    {/* Customers - Clienti */}
                    <Stack.Group>
                        <Stack.Screen
                            name="CustomersList"
                            component={CustomersListScreen}
                            options={{
                                title: 'Clienti',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="AddCustomer"
                            component={AddCustomerScreen}
                            options={{
                                title: 'Nuovo Cliente',
                                headerShown: false,
                                presentation: 'modal',
                                animation: 'slide_from_bottom',
                            }}
                        />

                        <Stack.Screen
                            name="EditCustomer"
                            component={AddCustomerScreen}
                            options={{
                                title: 'Modifica Cliente',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="CustomerDetail"
                            component={CustomerDetailScreen}
                            options={{
                                title: 'Dettaglio Cliente',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />
                    </Stack.Group>

                    {/* Bookings - Prenotazioni */}
                    <Stack.Group>
                        <Stack.Screen
                            name="MechanicBookings"
                            component={MechanicBookingsScreen}
                            options={{
                                title: 'Richieste Prenotazione',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="MechanicBookingDetail"
                            component={BookingDetailScreen}
                            options={{
                                title: 'Dettaglio Prenotazione',
                                headerShown: false,
                                animation: 'slide_from_right',
                            }}
                        />

                        <Stack.Screen
                            name="CreateQuote"
                            component={PlaceholderScreen}
                            options={{
                                title: 'Crea Preventivo',
                                headerShown: false,
                                presentation: 'modal',
                                animation: 'slide_from_bottom',
                            }}
                        />
                    </Stack.Group>
                </>
            ) : (
                // ============================================
                // OWNER FLOW (Proprietario Auto)
                // ============================================
                <Stack.Group>
                    {/* Home */}
                    <Stack.Screen
                        name="Home"
                        component={HomeScreen}
                        options={{
                            title: 'Home',
                            headerShown: false,
                        }}
                    />

                    {/* Vehicle Management */}
                    <Stack.Screen
                        name="AddVehicle"
                        component={GuardedAddVehicleScreen}
                        options={{
                            title: 'Aggiungi Veicolo',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    <Stack.Screen
                        name="CarDetail"
                        component={CarDetailScreen}
                        options={{
                            title: 'Dettaglio Veicolo',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="VehicleList"
                        component={VehicleListWithLayout}
                        options={{
                            title: 'I Miei Veicoli',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="CarsList"
                        component={CarsListScreen}
                        options={{
                            title: 'Lista Veicoli',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="OwnershipTransfer"
                        component={OwnershipTransferScreen}
                        options={{
                            title: 'Trasferimento Proprietà',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Maintenance */}
                    <Stack.Screen
                        name="MaintenanceHistory"
                        component={MaintenanceHistoryScreen}
                        options={{
                            title: 'Cronologia Manutenzioni',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="AddMaintenance"
                        component={AddMaintenanceScreen}
                        options={{
                            title: 'Nuova Manutenzione',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    <Stack.Screen
                        name="MaintenanceDetail"
                        component={MaintenanceDetailScreen}
                        options={{
                            title: 'Dettaglio Manutenzione',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Fuel & Expenses */}
                    <Stack.Screen
                        name="FuelTracking"
                        component={FuelTrackingScreen}
                        options={{
                            title: 'Tracciamento Carburante',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="ExpenseTracker"
                        component={ExpenseTrackerScreen}
                        options={{
                            title: 'Gestione Spese',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="CarExpenses"
                        component={ExpenseTrackerScreen}
                        options={{
                            title: 'Spese Veicolo',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Add Fuel & Expense Screens */}
                    <Stack.Screen
                        name="AddFuel"
                        component={AddFuelScreen}
                        options={{
                            title: 'Aggiungi Rifornimento',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    <Stack.Screen
                        name="AddExpense"
                        component={AddExpenseScreen}
                        options={{
                            title: 'Nuova Spesa',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    <Stack.Screen
                        name="AddDocument"
                        component={PlaceholderScreen}
                        options={{
                            title: 'Aggiungi Documento',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    <Stack.Screen
                        name="Reminders"
                        component={RemindersWithLayout}
                        options={{
                            title: 'Promemoria',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="AddReminder"
                        component={AddReminderScreen}
                        options={{
                            title: 'Nuovo Promemoria',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="ReminderDetail"
                        component={ReminderDetailScreen}
                        options={{
                            title: 'Dettaglio Promemoria',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Voci che aprono una funzione non ancora costruita */}
                    <Stack.Screen name="EditMaintenance" component={PlaceholderScreen} options={{ title: 'Modifica Manutenzione', headerShown: false }} />
                    <Stack.Screen name="ExpenseDetail" component={PlaceholderScreen} options={{ title: 'Dettaglio Spesa', headerShown: false }} />
                    <Stack.Screen name="ExpenseAnalytics" component={PlaceholderScreen} options={{ title: 'Analisi Spese', headerShown: false }} />

                    {/* Vehicle View Requests */}
                    <Stack.Screen
                        name="RequestVehicleView"
                        component={RequestVehicleViewScreen}
                        options={{
                            title: 'Richiedi Visualizzazione',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="MyVehicleViewRequests"
                        component={MyVehicleViewRequestsScreen}
                        options={{
                            title: 'Le Mie Richieste',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="ViewRequests"
                        component={ViewRequestsScreen}
                        options={{
                            title: 'Richieste Ricevute',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="VehicleDataView"
                        component={VehicleDataViewScreen}
                        options={{
                            title: 'Dati Veicolo',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Booking System */}
                    <Stack.Screen
                        name="WorkshopSearch"
                        component={WorkshopSearchScreen}
                        options={{
                            title: 'Cerca Officina',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="WorkshopDetail"
                        component={PlaceholderScreen}
                        options={{
                            title: 'Dettaglio Officina',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="BookingRequest"
                        component={BookingRequestScreen}
                        options={{
                            title: 'Nuova Prenotazione',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="BookingsDashboard"
                        component={BookingsDashboardScreen}
                        options={{
                            title: 'Le Mie Prenotazioni',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    <Stack.Screen
                        name="BookingDetail"
                        component={BookingDetailScreen}
                        options={{
                            title: 'Dettaglio Prenotazione',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* Settings */}
                    <Stack.Screen
                        name="Settings"
                        component={SettingsScreen}
                        options={{
                            title: 'Impostazioni',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />
                </Stack.Group>
            )}

            {/* ============================================ */}
            {/* COMMON SCREENS (Profile & Privacy) */}
            {/* Disponibili per Owner e Mechanic */}
            {/* ============================================ */}
            {isAuthenticated && (
                <Stack.Group>
                    {/* Profile - Profilo Utente */}
                    <Stack.Screen
                        name="Profile"
                        component={ProfileWithLayout}
                        options={{
                            title: 'Profilo',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />

                    {/* EditProfile - Modifica Profilo */}
                    <Stack.Screen
                        name="EditProfile"
                        component={EditProfileScreen}
                        options={{
                            title: 'Modifica Profilo',
                            headerShown: false,
                            presentation: 'modal',
                            animation: 'slide_from_bottom',
                        }}
                    />

                    {/* Privacy - Privacy Policy */}
                    <Stack.Screen
                        name="Privacy"
                        component={PrivacyScreen}
                        options={{
                            title: 'Privacy Policy',
                            headerShown: false,
                            animation: 'slide_from_right',
                        }}
                    />
                </Stack.Group>
            )}
        </Stack.Navigator>
    );
}

// ============================================
// NAVIGATION HELPERS
// ============================================
export const navigationRef = React.createRef<any>();

export function navigate(name: keyof RootStackParamList, params?: any) {
    navigationRef.current?.navigate(name, params);
}

export function goBack() {
    navigationRef.current?.goBack();
}

export function reset(routeName: keyof RootStackParamList) {
    navigationRef.current?.reset({
        index: 0,
        routes: [{ name: routeName }],
    });
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: '#64748B',
        fontWeight: '500',
    },
    placeholder: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        gap: 16,
    },
    placeholderTitle: {
        fontSize: 24,
        fontWeight: '700',
        textAlign: 'center',
    },
    placeholderText: {
        fontSize: 16,
        textAlign: 'center',
    },
    placeholderBackButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 12,
    },
    placeholderBackText: {
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
    },
});