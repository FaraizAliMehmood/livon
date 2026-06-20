import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar,
  TextInput, Animated, Dimensions, Alert, Modal, FlatList, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';

import {
  ArrowLeft, Calendar, Clock, Video, Mic, Swords, Plus, Bell,
  ChevronDown, Check, Trash2, CalendarDays, Timer, Shield,
  X,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { ScheduledLive } from '../types';
import { mockScheduledLives } from '../mocks/data';
import type { RootStackParamList } from '../types/navigation';

type LiveScheduleNavigation = NativeStackNavigationProp<RootStackParamList, 'LiveSchedule'>;

const { width } = Dimensions.get('window');

type TabFilter = 'all' | 'upcoming' | 'completed' | 'expired';

const MODE_CONFIG = {
  video: { icon: Video, label: 'Video', color: '#FF2D55', gradient: ['#FF2D55', '#FF6B8A'] as const },
  audio: { icon: Mic, label: 'Audio', color: '#FF9500', gradient: ['#FF9500', '#FFB340'] as const },
  pk: { icon: Swords, label: 'PK Battle', color: '#7B61FF', gradient: ['#7B61FF', '#A594FF'] as const },
};

const VALID_DAY_OPTIONS = [1, 3, 7, 14, 30, 60, 90];

const HALF_HOURS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

function getDateString(timestamp: number): string {
  const d = new Date(timestamp);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function getRelativeDate(timestamp: number): string {
  const now = Date.now();
  const diff = timestamp - now;
  const days = Math.ceil(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 0) return `${Math.abs(days)} days ago`;
  if (days <= 7) return `In ${days} days`;
  return getDateString(timestamp);
}

function getStatusColor(status: ScheduledLive['status']): string {
  switch (status) {
    case 'upcoming': return '#34C759';
    case 'live': return '#FF2D55';
    case 'completed': return '#0A84FF';
    case 'expired': return Colors.textMuted;
  }
}

function getStatusLabel(status: ScheduledLive['status']): string {
  switch (status) {
    case 'upcoming': return 'Upcoming';
    case 'live': return 'LIVE NOW';
    case 'completed': return 'Completed';
    case 'expired': return 'Expired';
  }
}

export default function LiveScheduleScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<LiveScheduleNavigation>();
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [schedules, setSchedules] = useState<ScheduledLive[]>(mockScheduledLives);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showTimePickerModal, setShowTimePickerModal] = useState<boolean>(false);
  const [timePickerTarget, setTimePickerTarget] = useState<'start' | 'end'>('start');
  const [showDatePickerModal, setShowDatePickerModal] = useState<boolean>(false);

  const [formTitle, setFormTitle] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formMode, setFormMode] = useState<'video' | 'audio' | 'pk'>('video');
  const [formStartTime, setFormStartTime] = useState<string>('20:00');
  const [formEndTime, setFormEndTime] = useState<string>('22:00');
  const [formValidDays, setFormValidDays] = useState<number>(7);
  const [formTags, setFormTags] = useState<string>('');
  const [formDate, setFormDate] = useState<number>(Date.now() + 86400000);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const createBtnAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [headerAnim]);

  const filteredSchedules = schedules.filter(s => {
    if (activeTab === 'all') return true;
    return s.status === activeTab;
  });

  const upcomingCount = schedules.filter(s => s.status === 'upcoming').length;
  const completedCount = schedules.filter(s => s.status === 'completed').length;

  const handleCreateSchedule = useCallback(() => {
    if (!formTitle.trim()) {
      Alert.alert('Required', 'Please enter a title for your scheduled live.');
      return;
    }
    const newSchedule: ScheduledLive = {
      id: `sl_${Date.now()}`,
      title: formTitle.trim(),
      description: formDescription.trim(),
      scheduledDate: formDate,
      startTime: formStartTime,
      endTime: formEndTime,
      validDays: formValidDays,
      mode: formMode,
      status: 'upcoming',
      reminders: 0,
      tags: formTags.split(',').map(t => t.trim()).filter(Boolean),
      createdAt: Date.now(),
    };
    setSchedules(prev => [newSchedule, ...prev]);
    setShowCreateModal(false);
    setFormTitle('');
    setFormDescription('');
    setFormMode('video');
    setFormStartTime('20:00');
    setFormEndTime('22:00');
    setFormValidDays(7);
    setFormTags('');
    setFormDate(Date.now() + 86400000);
    console.log('[LiveSchedule] Created new schedule:', newSchedule.id);
    Alert.alert('Scheduled!', `Your live "${newSchedule.title}" has been scheduled.`);
  }, [formTitle, formDescription, formDate, formStartTime, formEndTime, formValidDays, formMode, formTags]);

  const handleDeleteSchedule = useCallback((id: string) => {
    Alert.alert('Delete Schedule', 'Are you sure you want to delete this scheduled live?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          setSchedules(prev => prev.filter(s => s.id !== id));
          console.log('[LiveSchedule] Deleted schedule:', id);
        },
      },
    ]);
  }, []);

  const handleCreateBtnPress = useCallback(() => {
    Animated.sequence([
      Animated.timing(createBtnAnim, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.timing(createBtnAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start(() => setShowCreateModal(true));
  }, [createBtnAnim]);

  const openTimePicker = useCallback((target: 'start' | 'end') => {
    setTimePickerTarget(target);
    setShowTimePickerModal(true);
  }, []);

  const generateDateOptions = useCallback((): { label: string; value: number }[] => {
    const options: { label: string; value: number }[] = [];
    const now = new Date();
    for (let i = 0; i < 30; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : getDateString(d.getTime());
      options.push({ label, value: d.getTime() });
    }
    return options;
  }, []);

  const renderScheduleCard = useCallback((item: ScheduledLive, index: number) => {
    const modeConf = MODE_CONFIG[item.mode];
    const ModeIcon = modeConf.icon;
    const statusColor = getStatusColor(item.status);

    return (
      <Animated.View
        key={item.id}
        style={[
          styles.scheduleCard,
          {
            opacity: headerAnim,
            transform: [{
              translateY: headerAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [30 + index * 10, 0],
              }),
            }],
          },
        ]}
      >
        <View style={styles.cardTop}>
          {item.coverImage && (
            <Image source={{ uri: item.coverImage }} style={styles.cardCover} />
          )}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.85)']}
            style={styles.cardCoverOverlay}
          />
          <View style={styles.cardCoverContent}>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '25' }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: statusColor }]}>{getStatusLabel(item.status)}</Text>
            </View>
            <View style={styles.cardActions}>
              {item.status === 'upcoming' && (
                <TouchableOpacity
                  style={styles.cardActionBtn}
                  onPress={() => handleDeleteSchedule(item.id)}
                  testID={`delete-schedule-${item.id}`}
                >
                  <Trash2 size={14} color="#FF3B30" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
            <LinearGradient colors={[...modeConf.gradient]} style={styles.modeBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <ModeIcon size={10} color="#FFF" />
              <Text style={styles.modeBadgeText}>{modeConf.label}</Text>
            </LinearGradient>
          </View>

          {item.description ? (
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}

          <View style={styles.cardMetaGrid}>
            <View style={styles.metaItem}>
              <View style={[styles.metaIcon, { backgroundColor: '#FF2D5515' }]}>
                <Calendar size={12} color="#FF2D55" />
              </View>
              <View>
                <Text style={styles.metaLabel}>Date</Text>
                <Text style={styles.metaValue}>{getRelativeDate(item.scheduledDate)}</Text>
              </View>
            </View>
            <View style={styles.metaItem}>
              <View style={[styles.metaIcon, { backgroundColor: '#0A84FF15' }]}>
                <Clock size={12} color="#0A84FF" />
              </View>
              <View>
                <Text style={styles.metaLabel}>Time</Text>
                <Text style={styles.metaValue}>{item.startTime} - {item.endTime}</Text>
              </View>
            </View>
            <View style={styles.metaItem}>
              <View style={[styles.metaIcon, { backgroundColor: '#34C75915' }]}>
                <CalendarDays size={12} color="#34C759" />
              </View>
              <View>
                <Text style={styles.metaLabel}>Valid</Text>
                <Text style={styles.metaValue}>{item.validDays} day{item.validDays > 1 ? 's' : ''}</Text>
              </View>
            </View>
            <View style={styles.metaItem}>
              <View style={[styles.metaIcon, { backgroundColor: '#FFD70015' }]}>
                <Bell size={12} color="#FFD700" />
              </View>
              <View>
                <Text style={styles.metaLabel}>Reminders</Text>
                <Text style={styles.metaValue}>{item.reminders}</Text>
              </View>
            </View>
          </View>

          {item.tags.length > 0 && (
            <View style={styles.tagRow}>
              {item.tags.map(tag => (
                <View key={tag} style={styles.tagChip}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.cardFooter}>
            <Text style={styles.cardDate}>{getDateString(item.scheduledDate)}</Text>
            {item.status === 'upcoming' && (
              <TouchableOpacity style={styles.reminderBtn} activeOpacity={0.7}>
                <Bell size={12} color="#FFD700" />
                <Text style={styles.reminderBtnText}>Set Reminder</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Animated.View>
    );
  }, [headerAnim, handleDeleteSchedule]);

  const renderCreateModal = () => (
    <Modal visible={showCreateModal} animationType="slide" transparent testID="create-schedule-modal">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.modalHandle} />

          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Schedule Live</Text>
            <TouchableOpacity onPress={() => setShowCreateModal(false)} testID="close-create-modal">
              <X size={22} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
            <Text style={styles.formLabel}>Title</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Enter live stream title..."
              placeholderTextColor={Colors.textMuted}
              value={formTitle}
              onChangeText={setFormTitle}
              maxLength={80}
              testID="schedule-title-input"
            />

            <Text style={styles.formLabel}>Description</Text>
            <TextInput
              style={[styles.formInput, styles.formTextArea]}
              placeholder="What's your live about?"
              placeholderTextColor={Colors.textMuted}
              value={formDescription}
              onChangeText={setFormDescription}
              multiline
              maxLength={200}
              textAlignVertical="top"
              testID="schedule-desc-input"
            />

            <Text style={styles.formLabel}>Live Mode</Text>
            <View style={styles.modeRow}>
              {(Object.keys(MODE_CONFIG) as Array<keyof typeof MODE_CONFIG>).map(key => {
                const conf = MODE_CONFIG[key];
                const Icon = conf.icon;
                const isActive = formMode === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.modeOption, isActive && { borderColor: conf.color }]}
                    onPress={() => setFormMode(key)}
                    testID={`mode-${key}`}
                  >
                    {isActive ? (
                      <LinearGradient colors={[...conf.gradient]} style={styles.modeOptionIconActive}>
                        <Icon size={16} color="#FFF" />
                      </LinearGradient>
                    ) : (
                      <View style={styles.modeOptionIcon}>
                        <Icon size={16} color={Colors.textMuted} />
                      </View>
                    )}
                    <Text style={[styles.modeOptionLabel, isActive && { color: conf.color }]}>{conf.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.formLabel}>Date</Text>
            <TouchableOpacity
              style={styles.datePickerBtn}
              onPress={() => setShowDatePickerModal(true)}
              testID="schedule-date-picker"
            >
              <Calendar size={16} color="#FF2D55" />
              <Text style={styles.datePickerText}>{getDateString(formDate)}</Text>
              <ChevronDown size={16} color={Colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.timeRow}>
              <View style={styles.timeCol}>
                <Text style={styles.formLabel}>Start Time</Text>
                <TouchableOpacity
                  style={styles.timePickerBtn}
                  onPress={() => openTimePicker('start')}
                  testID="schedule-start-time"
                >
                  <Clock size={14} color="#0A84FF" />
                  <Text style={styles.timePickerText}>{formStartTime}</Text>
                  <ChevronDown size={14} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>
              <View style={styles.timeSeparator}>
                <Text style={styles.timeSepText}>to</Text>
              </View>
              <View style={styles.timeCol}>
                <Text style={styles.formLabel}>End Time</Text>
                <TouchableOpacity
                  style={styles.timePickerBtn}
                  onPress={() => openTimePicker('end')}
                  testID="schedule-end-time"
                >
                  <Clock size={14} color="#0A84FF" />
                  <Text style={styles.timePickerText}>{formEndTime}</Text>
                  <ChevronDown size={14} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.formLabel}>Valid Days</Text>
            <Text style={styles.formHint}>How long this schedule remains active and visible</Text>
            <View style={styles.validDaysRow}>
              {VALID_DAY_OPTIONS.map(d => (
                <TouchableOpacity
                  key={d}
                  style={[styles.validDayChip, formValidDays === d && styles.validDayChipActive]}
                  onPress={() => setFormValidDays(d)}
                  testID={`valid-day-${d}`}
                >
                  <Text style={[styles.validDayText, formValidDays === d && styles.validDayTextActive]}>
                    {d}d
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.validDayInfo}>
              <Shield size={14} color="#34C759" />
              <Text style={styles.validDayInfoText}>
                This schedule will be valid for {formValidDays} day{formValidDays > 1 ? 's' : ''} from the scheduled date.
                {formValidDays > 7 ? ' Great for recurring events!' : ''}
              </Text>
            </View>

            <Text style={styles.formLabel}>Tags (comma separated)</Text>
            <TextInput
              style={styles.formInput}
              placeholder="music, fun, karaoke..."
              placeholderTextColor={Colors.textMuted}
              value={formTags}
              onChangeText={setFormTags}
              testID="schedule-tags-input"
            />

            <TouchableOpacity
              style={styles.createBtn}
              onPress={handleCreateSchedule}
              activeOpacity={0.85}
              testID="confirm-create-schedule"
            >
              <LinearGradient
                colors={['#FF2D55', '#FF6B8A']}
                style={styles.createBtnGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <CalendarDays size={18} color="#FFF" />
                <Text style={styles.createBtnText}>Schedule Live</Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderTimePickerModal = () => (
    <Modal visible={showTimePickerModal} animationType="slide" transparent>
      <View style={styles.pickerOverlay}>
        <View style={[styles.pickerContent, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>
              {timePickerTarget === 'start' ? 'Start Time' : 'End Time'}
            </Text>
            <TouchableOpacity onPress={() => setShowTimePickerModal(false)}>
              <X size={20} color={Colors.text} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={HALF_HOURS}
            keyExtractor={item => item}
            style={styles.pickerList}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = timePickerTarget === 'start' ? item === formStartTime : item === formEndTime;
              return (
                <TouchableOpacity
                  style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                  onPress={() => {
                    if (timePickerTarget === 'start') setFormStartTime(item);
                    else setFormEndTime(item);
                    setShowTimePickerModal(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, isSelected && styles.pickerItemTextActive]}>{item}</Text>
                  {isSelected && <Check size={16} color="#FF2D55" />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );

  const renderDatePickerModal = () => {
    const options = generateDateOptions();
    return (
      <Modal visible={showDatePickerModal} animationType="slide" transparent>
        <View style={styles.pickerOverlay}>
          <View style={[styles.pickerContent, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Select Date</Text>
              <TouchableOpacity onPress={() => setShowDatePickerModal(false)}>
                <X size={20} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={options}
              keyExtractor={item => String(item.value)}
              style={styles.pickerList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const dayStart = new Date(formDate);
                dayStart.setHours(0, 0, 0, 0);
                const optDay = new Date(item.value);
                optDay.setHours(0, 0, 0, 0);
                const isSelected = dayStart.getTime() === optDay.getTime();
                return (
                  <TouchableOpacity
                    style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                    onPress={() => {
                      setFormDate(item.value);
                      setShowDatePickerModal(false);
                    }}
                  >
                    <Text style={[styles.pickerItemText, isSelected && styles.pickerItemTextActive]}>{item.label}</Text>
                    {isSelected && <Check size={16} color="#FF2D55" />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0B0B1A', '#12091F', '#0B0B1A']} style={StyleSheet.absoluteFill} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} testID="back-btn">
          <ArrowLeft size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Live Schedule</Text>
          <Text style={styles.headerSub}>{upcomingCount} upcoming · {completedCount} completed</Text>
        </View>
        <Animated.View style={{ transform: [{ scale: createBtnAnim }] }}>
          <TouchableOpacity onPress={handleCreateBtnPress} testID="create-schedule-btn">
            <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.addBtn}>
              <Plus size={18} color="#FFF" />
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </View>

      <View style={styles.summaryRow}>
        <LinearGradient colors={['#1A1230', '#1E1540']} style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: '#FF2D5518' }]}>
            <Timer size={16} color="#FF2D55" />
          </View>
          <Text style={styles.summaryNum}>{schedules.length}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </LinearGradient>
        <LinearGradient colors={['#1A1230', '#1E1540']} style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: '#34C75918' }]}>
            <CalendarDays size={16} color="#34C759" />
          </View>
          <Text style={styles.summaryNum}>{upcomingCount}</Text>
          <Text style={styles.summaryLabel}>Upcoming</Text>
        </LinearGradient>
        <LinearGradient colors={['#1A1230', '#1E1540']} style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: '#FFD70018' }]}>
            <Bell size={16} color="#FFD700" />
          </View>
          <Text style={styles.summaryNum}>{schedules.reduce((a, s) => a + s.reminders, 0)}</Text>
          <Text style={styles.summaryLabel}>Reminders</Text>
        </LinearGradient>
      </View>

      <View style={styles.tabBar}>
        {(['all', 'upcoming', 'completed', 'expired'] as TabFilter[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabItem, activeTab === tab && styles.tabItemActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
            {activeTab === tab && <View style={styles.tabIndicator} />}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.listContainer}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredSchedules.length === 0 ? (
          <View style={styles.emptyState}>
            <CalendarDays size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No Scheduled Lives</Text>
            <Text style={styles.emptyDesc}>
              {activeTab === 'all'
                ? 'Create your first scheduled live stream to get started!'
                : `No ${activeTab} scheduled lives found.`}
            </Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={handleCreateBtnPress}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.emptyBtnGradient}>
                <Plus size={16} color="#FFF" />
                <Text style={styles.emptyBtnText}>Schedule Now</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          filteredSchedules.map((item, index) => renderScheduleCard(item, index))
        )}
      </ScrollView>

      {renderCreateModal()}
      {renderTimePickerModal()}
      {renderDatePickerModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
    letterSpacing: -0.3,
  },
  headerSub: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 12,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  summaryNum: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '800' as const,
  },
  summaryLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '600' as const,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  tabItemActive: {},
  tabText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: Colors.text,
    fontWeight: '800' as const,
  },
  tabIndicator: {
    width: 16,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FF2D55',
    marginTop: 4,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  scheduleCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 18,
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardTop: {
    height: 120,
    backgroundColor: Colors.darkSurface,
    position: 'relative',
  },
  cardCover: {
    width: '100%',
    height: '100%',
  },
  cardCoverOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
  },
  cardCoverContent: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700' as const,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 6,
  },
  cardActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    flex: 1,
    marginRight: 8,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  modeBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  cardDesc: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  cardMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: (width - 32 - 28 - 10) / 2 - 5,
  },
  metaIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaLabel: {
    color: Colors.textMuted,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  metaValue: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  tagChip: {
    backgroundColor: 'rgba(255,45,85,0.1)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
    color: '#FF6B8A',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 10,
  },
  cardDate: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  reminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFD70012',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  reminderBtnText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700' as const,
  },
  emptyDesc: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center' as const,
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  emptyBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 8,
  },
  emptyBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  emptyBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingTop: 8,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  modalTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
  },
  modalScroll: {
    paddingHorizontal: 20,
  },
  formLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700' as const,
    marginBottom: 8,
    marginTop: 14,
  },
  formHint: {
    color: Colors.textMuted,
    fontSize: 11,
    marginBottom: 8,
    marginTop: -4,
  },
  formInput: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 14,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  formTextArea: {
    height: 80,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeOption: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.darkCard,
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
  },
  modeOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOptionIconActive: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOptionLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  datePickerText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
    flex: 1,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  timeCol: {
    flex: 1,
  },
  timeSeparator: {
    paddingBottom: 14,
  },
  timeSepText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  timePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  timePickerText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
    flex: 1,
  },
  validDaysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  validDayChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  validDayChipActive: {
    backgroundColor: '#FF2D5518',
    borderColor: '#FF2D55',
  },
  validDayText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  validDayTextActive: {
    color: '#FF2D55',
  },
  validDayInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#34C75910',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 0.5,
    borderColor: '#34C75925',
  },
  validDayInfoText: {
    color: '#34C759',
    fontSize: 12,
    fontWeight: '500' as const,
    flex: 1,
    lineHeight: 18,
  },
  createBtn: {
    borderRadius: 24,
    overflow: 'hidden',
    marginTop: 24,
    marginBottom: 20,
  },
  createBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  createBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  pickerContent: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '55%',
    paddingTop: 12,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  pickerTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700' as const,
  },
  pickerList: {
    paddingHorizontal: 12,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    marginVertical: 2,
  },
  pickerItemActive: {
    backgroundColor: '#FF2D5512',
  },
  pickerItemText: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '500' as const,
  },
  pickerItemTextActive: {
    color: '#FF2D55',
    fontWeight: '700' as const,
  },
});
