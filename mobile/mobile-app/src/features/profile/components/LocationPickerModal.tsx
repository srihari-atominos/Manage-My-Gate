import { Icon } from '@/components/ui/icon';
import React, { useState, useMemo } from 'react';
import * as Location from 'expo-location';
import {
  View,
  Modal,
  Pressable,
  ScrollView,
  TextInput as RNTextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import {
  X,
  MapPin,
  LocateFixed,
  ChevronRight,
  Search,
  Check,
  Globe,
  Building2,
  Navigation,
  ArrowLeft,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/common/Chip';
import { SheetGrabHandle } from '@/components/ui/SheetGrabHandle';
import { useTranslation } from '@/src/utils/i18n';
import {
  COUNTRIES_DATA,
  POPULAR_LOCATIONS,
  reverseGeocodeCoords,
  CountryData,
  StateData,
} from '../data/locationData';
import { AppLoader } from '@/components/ui/AppLoader';
import { useTheme } from '@/lib/theme';

export interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  currentValue?: string;
  onSelectLocation: (location: string) => void;
}

type PickerStep = 'country' | 'state' | 'city';

export function LocationPickerModal({
  visible,
  onClose,
  currentValue = '',
  onSelectLocation,
}: LocationPickerModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [step, setStep] = useState<PickerStep>('country');
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const [selectedState, setSelectedState] = useState<StateData | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [customCity, setCustomCity] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Initialize or reset state when opening
  React.useEffect(() => {
    if (visible) {
      setStep('country');
      setSelectedCountry(null);
      setSelectedState(null);
      setSelectedCity('');
      setCustomCity('');
      setSearchQuery('');
      setLocationError(null);
    }
  }, [visible]);

  // Handle GPS / Current Location Detection
  const handleDetectCurrentLocation = async () => {
    setIsDetectingLocation(true);
    setLocationError(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsDetectingLocation(false);
        setLocationError(t('location_permission_denied', 'Location permission denied. Please choose manually.'));
        return;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = location.coords;

      const formatted = await reverseGeocodeCoords(latitude, longitude);
      if (formatted) {
        onSelectLocation(formatted);
        onClose();
      } else {
        setLocationError(t('location_not_resolved', 'Could not resolve address details. Please choose manually.'));
      }
    } catch (err: any) {
      console.warn('[LocationPicker] Geolocation error:', err);
      setLocationError(t('reverse_geo_failed', 'Unable to detect location. Please choose from the list.'));
    } finally {
      setIsDetectingLocation(false);
    }
  };

  // Direct quick search matches across all countries, states, and cities
  const directSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];

    const matches: { formatted: string; country: string; state: string; city: string }[] = [];

    for (const c of COUNTRIES_DATA) {
      if (c.name.toLowerCase().includes(q)) {
        matches.push({
          formatted: `${c.name}`,
          country: c.name,
          state: '',
          city: '',
        });
      }
      for (const s of c.states) {
        if (s.name.toLowerCase().includes(q)) {
          matches.push({
            formatted: `${s.name}, ${c.name}`,
            country: c.name,
            state: s.name,
            city: '',
          });
        }
        for (const city of s.cities) {
          if (city.toLowerCase().includes(q)) {
            matches.push({
              formatted: `${city}, ${s.name}, ${c.name}`,
              country: c.name,
              state: s.name,
              city,
            });
          }
          if (matches.length >= 25) break;
        }
        if (matches.length >= 25) break;
      }
      if (matches.length >= 25) break;
    }

    return matches;
  }, [searchQuery]);

  // Step 1: Filtered Countries
  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return COUNTRIES_DATA;
    return COUNTRIES_DATA.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // Step 2: Filtered States
  const filteredStates = useMemo(() => {
    if (!selectedCountry) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selectedCountry.states;
    return selectedCountry.states.filter((s) => s.name.toLowerCase().includes(q));
  }, [selectedCountry, searchQuery]);

  // Step 3: Filtered Cities
  const filteredCities = useMemo(() => {
    if (!selectedState) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selectedState.cities;
    return selectedState.cities.filter((city) => city.toLowerCase().includes(q));
  }, [selectedState, searchQuery]);

  const handleSelectCountry = (country: CountryData) => {
    setSelectedCountry(country);
    setSelectedState(null);
    setSelectedCity('');
    setSearchQuery('');
    setStep('state');
  };

  const handleSelectState = (state: StateData) => {
    setSelectedState(state);
    setSelectedCity('');
    setSearchQuery('');
    setStep('city');
  };

  const handleSelectCity = (city: string) => {
    setSelectedCity(city);
    const finalLocation = `${city}, ${selectedState?.name}, ${selectedCountry?.name}`;
    onSelectLocation(finalLocation);
    onClose();
  };

  const handleConfirmCustomCity = () => {
    const city = customCity.trim() || selectedCity.trim();
    if (!city) return;
    const finalLocation = `${city}, ${selectedState?.name}, ${selectedCountry?.name}`;
    onSelectLocation(finalLocation);
    onClose();
  };

  const handleSelectQuickLocation = (loc: string) => {
    onSelectLocation(loc);
    onClose();
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingContainer
        className="flex-1 justify-end"
        style={{ backgroundColor: colors.overlay }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={onClose} />

        <View className="max-h-[90%] w-full max-w-[640px] shrink self-center overflow-hidden rounded-t-3xl bg-popover shadow-2xl">
          <SheetGrabHandle onClose={onClose} />

          {/* Modal Header */}
          <View className="flex-row items-center justify-between border-b border-border px-5 pb-3 pt-1">
            <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
              {step !== 'country' ? (
                <Pressable
                  onPress={() => {
                    if (step === 'city') setStep('state');
                    else if (step === 'state') setStep('country');
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  className="size-9 items-center justify-center rounded-full bg-muted active:bg-secondary"
                  accessibilityLabel="Go Back"
                >
                  <Icon as={ArrowLeft} size={16} className="text-foreground" />
                </Pressable>
              ) : (
                <View className="size-9 items-center justify-center rounded-xl bg-primary/10">
                  <Icon as={MapPin} size={18} className="text-primary" />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">
                  {step === 'country' && t('select_country', 'Select Country')}
                  {step === 'state' && t('select_state', 'Select State / Region')}
                  {step === 'city' && t('select_city', 'Select City / Area')}
                </Text>
                <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                  {step === 'country' && t('choose_country_desc', 'Select your country or use current GPS')}
                  {step === 'state' && `${selectedCountry?.name}`}
                  {step === 'city' && `${selectedState?.name}, ${selectedCountry?.name}`}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              className="size-9 items-center justify-center rounded-full bg-muted active:bg-secondary"
              accessibilityLabel="Close"
            >
              <Icon as={X} size={16} className="text-muted-foreground" />
            </Pressable>
          </View>

          {/* Breadcrumb Steps Navigation */}
          <View className="border-b border-border">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerClassName="flex-row items-center gap-2 px-5 py-2">
            <Pressable
              accessibilityState={{ selected: step === 'country' }}
              accessibilityRole="button"
              onPress={() => setStep('country')}
              className={`px-3 py-1 rounded-lg ${step === 'country' ? 'bg-secondary' : 'bg-transparent'} min-h-[2.75rem] justify-center active:opacity-70`}
            >
              <Text className={`text-xs font-semibold ${step === 'country' ? 'text-primary-ink' : 'text-muted-foreground'}`}>
                1. {selectedCountry ? selectedCountry.name : t('country', 'Country')}
              </Text>
            </Pressable>

            <Icon as={ChevronRight} size={12} className="text-muted-foreground/60" />

            <Pressable
              accessibilityState={{ selected: step === 'state' }}
              accessibilityRole="button"
              disabled={!selectedCountry}
              onPress={() => setStep('state')}
              className={`px-3 py-1 rounded-lg ${step === 'state' ? 'bg-secondary' : 'bg-transparent'} min-h-[2.75rem] justify-center active:opacity-70`}
            >
              <Text className={`text-xs font-semibold ${step === 'state' ? 'text-primary-ink' : selectedCountry ? 'text-foreground' : 'text-muted-foreground'}`}>
                2. {selectedState ? selectedState.name : t('state', 'State')}
              </Text>
            </Pressable>

            <Icon as={ChevronRight} size={12} className="text-muted-foreground/60" />

            <View className={`px-3 py-1 rounded-lg ${step === 'city' ? 'bg-secondary' : 'bg-transparent'}`}>
              <Text className={`text-xs font-semibold ${step === 'city' ? 'text-primary-ink' : 'text-muted-foreground'}`}>
                3. {selectedCity ? selectedCity : t('city', 'City')}
              </Text>
            </View>
          </ScrollView>
          </View>

          {/* 1-Tap "Use Current Location" Action Button */}
          <View className="px-5 pt-3 pb-2">
            <Pressable
              onPress={handleDetectCurrentLocation}
              disabled={isDetectingLocation}
              accessibilityRole="button"
              className="min-h-[3.25rem] flex-row items-center justify-between rounded-2xl bg-secondary p-3 active:opacity-80"
            >
              <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                <View className="size-10 items-center justify-center rounded-xl bg-card">
                  {isDetectingLocation ? (
                    <AppLoader variant="inline" />
                  ) : (
                    <Icon as={LocateFixed} size={18} className="text-primary" />
                  )}
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-foreground">
                    {t('use_current_location', 'Use Current Location')}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {isDetectingLocation
                      ? t('detecting_location', 'Detecting GPS and city...')
                      : t('auto_detect_location', 'Auto-detect city, state & country')}
                  </Text>
                </View>
              </View>
              <Icon as={Navigation} size={15} className="text-primary shrink-0" />
            </Pressable>

            {locationError && (
              <View accessibilityRole="alert" className="mt-2 rounded-xl border border-danger/20 bg-danger-soft p-3">
                <Text className="text-xs font-medium text-danger">{locationError}</Text>
              </View>
            )}
          </View>

          {/* Quick Popular Locations Section */}
          <View className="px-5 py-2">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mb-2">
              {t('popular_locations', 'Popular Locations')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-2 pb-1">
              {POPULAR_LOCATIONS.slice(0, 8).map((loc) => {
                const cityName = loc.split(',')[0];
                const isSelected = currentValue === loc;
                return (
                  <Chip
                    key={loc}
                    label={cityName}
                    selected={isSelected}
                    shape="pill"
                    onPress={() => handleSelectQuickLocation(loc)}
                    className="me-2"
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* Search Bar */}
          <View className="px-5 py-2">
            <View className="min-h-touch flex-row items-center rounded-xl border border-input bg-card px-3 py-2">
              <Icon as={Search} size={16} className="text-muted-foreground me-2" />
              <RNTextInput
                accessibilityLabel={"Search locations"}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={
                  step === 'country'
                    ? t('search_country_or_city', 'Search country, state or city...')
                    : step === 'state'
                    ? t('search_state', 'Search state / province...')
                    : t('search_city', 'Search city / locality...')
                }
                placeholderTextColor={colors.subtle}
                className="flex-1 text-sm text-foreground py-0.5 outline-none font-medium"
                autoCapitalize="none"
              />
              {searchQuery ? (
                <Pressable accessibilityLabel={'Clear search'} onPress={() => setSearchQuery('')} hitSlop={12} accessibilityRole="button" className="p-1 active:opacity-70">
                  <Icon as={X} size={14} className="text-muted-foreground" />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Main List Content */}
          <ScrollView
            className="px-5 py-2"
            style={{ maxHeight: 400 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
            {/* If searching globally and has direct multi-tier matches */}
            {searchQuery.trim().length >= 2 && directSearchMatches.length > 0 && (
              <View className="mb-4">
                <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-primary-ink">
                  {t('search_results', 'Instant Location Results')} ({directSearchMatches.length})
                </Text>
                <View className="gap-2">
                  {directSearchMatches.map((item, idx) => (
                    <Pressable
                      key={`${item.formatted}-${idx}`}
                      onPress={() => handleSelectQuickLocation(item.formatted)}
                      accessibilityRole="button"
                      className="min-h-[3.25rem] flex-row items-center justify-between rounded-xl border border-border bg-card p-3 active:bg-secondary"
                    >
                      <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                        <Icon as={MapPin} size={15} className="text-primary shrink-0" />
                        <View className="flex-1">
                          <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                            {item.city || item.state || item.country}
                          </Text>
                          <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                            {item.formatted}
                          </Text>
                        </View>
                      </View>
                      <Icon as={ChevronRight} size={15} className="text-muted-foreground" />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* STEP 1: Country Selection */}
            {step === 'country' && (
              <View className="gap-2 pb-4">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mb-1">
                  {t('all_countries', 'All Countries')} ({filteredCountries.length})
                </Text>
                {filteredCountries.map((c) => {
                  const isSelected = selectedCountry?.code === c.code;
                  return (
                    <Pressable
                      accessibilityState={{ selected: !!isSelected }}
                      key={c.code}
                      onPress={() => handleSelectCountry(c)}
                      accessibilityRole="button"
                      className={`min-h-[3.25rem] flex-row items-center justify-between p-3 rounded-xl border ${
                        isSelected
                          ? 'bg-primary/10 border-primary'
                          : 'bg-card border-border active:bg-secondary'
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <View className="h-6 w-8 items-center justify-center rounded-md bg-primary/10">
                          <Text skipTranslate maxFontSizeMultiplier={1.3} className="text-2xs font-bold tracking-wide text-primary-ink">
                            {c.code}
                          </Text>
                        </View>
                        <Text className="text-sm font-semibold text-foreground">
                          {c.name}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Text className="text-xs text-muted-foreground font-medium">
                          {c.states.length} {t('states', 'regions')}
                        </Text>
                        <Icon as={ChevronRight} size={15} className="text-muted-foreground" />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* STEP 2: State Selection */}
            {step === 'state' && selectedCountry && (
              <View className="gap-2 pb-4">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                    {selectedCountry.name} {t('states_provinces', 'States / Provinces')}
                  </Text>
                  <Text className="text-xs text-muted-foreground font-medium">
                    {filteredStates.length} {t('available', 'available')}
                  </Text>
                </View>

                {filteredStates.map((s) => {
                  const isSelected = selectedState?.name === s.name;
                  return (
                    <Pressable
                      accessibilityState={{ selected: !!isSelected }}
                      key={s.name}
                      onPress={() => handleSelectState(s)}
                      accessibilityRole="button"
                      className={`min-h-[3.25rem] flex-row items-center justify-between p-3 rounded-xl border ${
                        isSelected
                          ? 'bg-primary/10 border-primary'
                          : 'bg-card border-border active:bg-secondary'
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <Icon as={Building2} size={16} className="text-muted-foreground" />
                        <Text className="text-sm font-semibold text-foreground">
                          {s.name}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Text className="text-xs text-muted-foreground font-medium">
                          {s.cities.length} {t('cities', 'cities')}
                        </Text>
                        <Icon as={ChevronRight} size={15} className="text-muted-foreground" />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* STEP 3: City Selection + Custom City input */}
            {step === 'city' && selectedState && selectedCountry && (
              <View className="gap-3 pb-4">
                <View className="rounded-xl bg-muted p-3">
                  <Text className="text-xs font-bold text-foreground mb-1">
                    {t('enter_custom_city', 'Enter Specific City / Town / Locality')}
                  </Text>
                  <View className="flex-row items-center gap-2 mt-1">
                    <RNTextInput
                      accessibilityLabel={t('enter_custom_city', 'Enter Specific City / Town / Locality')}
                      value={customCity}
                      onChangeText={setCustomCity}
                      placeholder={t('eg_locality', 'e.g. Indiranagar, Whitefield, Downtown')}
                      placeholderTextColor={colors.subtle}
                      className="min-h-touch flex-1 rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground"
                    />
                    <Button
                      size="sm"
                      variant="default"
                      disabled={!customCity.trim()}
                      onPress={handleConfirmCustomCity}
                      className="px-3"
                    >
                      <Text className="text-xs font-bold text-primary-foreground">{t('apply', 'Apply')}</Text>
                    </Button>
                  </View>
                </View>

                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mt-1">
                  {t('popular_cities_in', 'Major Cities in')} {selectedState.name}
                </Text>

                <View className="gap-2">
                  {filteredCities.map((city) => {
                    const isSelected = selectedCity === city;
                    return (
                      <Pressable
                        accessibilityState={{ selected: !!isSelected }}
                        key={city}
                        onPress={() => handleSelectCity(city)}
                        accessibilityRole="button"
                      className={`min-h-[3.25rem] flex-row items-center justify-between p-3 rounded-xl border ${
                          isSelected
                            ? 'bg-primary/10 border-primary'
                            : 'bg-card border-border active:bg-secondary'
                        }`}
                      >
                        <View className="flex-row items-center gap-3">
                          <Icon as={MapPin} size={16} className="text-primary" />
                          <Text className="text-sm font-semibold text-foreground">
                            {city}
                          </Text>
                        </View>
                        {isSelected ? (
                          <Icon as={Check} size={16} className="text-primary" />
                        ) : (
                          <Icon as={ChevronRight} size={15} className="text-muted-foreground" />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer action row if a selection is in progress */}
          <View className="flex-row items-center justify-between gap-2 border-t border-border bg-popover px-4 pt-4" style={{ paddingBottom: Math.max(insets.bottom, 12) + 12 }}>
            <Button
              variant="outline"
              size="default"
              onPress={onClose}
              className="flex-1 rounded-xl"
            >
              <Text className="text-sm font-semibold text-foreground">{t('cancel', 'Cancel')}</Text>
            </Button>

            {currentValue ? (
              <Button
                variant="secondary"
                size="default"
                onPress={() => {
                  onSelectLocation(currentValue);
                  onClose();
                }}
                className="flex-1 rounded-xl"
              >
                <Text className="text-sm font-semibold text-foreground">{t('keep_current', 'Keep Current')}</Text>
              </Button>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
}

export default LocationPickerModal;
