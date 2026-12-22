import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProfileUploadsService } from '../../../app/composition/useProfileUploadsService';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  SectionHeader,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import { ProfileUploadItem } from '../domain/profileUploadsService';

interface DocumentUploadsScreenProps {
  onAddNew: () => void;
  onEditUpload: (uploadId: string) => void;
}

type SortMode = 'date_desc' | 'date_asc' | 'size_asc' | 'size_desc';
type TypeFilter = 'all' | 'image' | 'pdf';

const SORT_OPTIONS: { key: SortMode; label: string }[] = [
  { key: 'date_desc', label: 'Created Date: Newest First' },
  { key: 'date_asc', label: 'Created Date: Oldest First' },
  { key: 'size_asc', label: 'File Size: Small to Large' },
  { key: 'size_desc', label: 'File Size: Large to Small' },
];

export function DocumentUploadsScreen({
  onAddNew,
  onEditUpload,
}: DocumentUploadsScreenProps) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const uploadsService = useProfileUploadsService();
  const { runWithoutBackgroundLock } = useVault();

  const [uploads, setUploads] = useState<ProfileUploadItem[]>([]);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [menuItem, setMenuItem] = useState<ProfileUploadItem | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('Decrypted Document');

  const loadUploads = useCallback(async () => {
    try {
      const list = await uploadsService.listUploads();
      setUploads(list);
    } catch {
      // Handled gracefully
    }
  }, [uploadsService]);

  useFocusEffect(
    useCallback(() => {
      loadUploads().catch(() => {});
    }, [loadUploads]),
  );

  const counts = useMemo(() => {
    let images = 0;
    let pdfs = 0;
    for (const u of uploads) {
      if (u.mimeType.includes('pdf')) {
        pdfs += 1;
      } else {
        images += 1;
      }
    }
    return { all: uploads.length, images, pdfs };
  }, [uploads]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = uploads.filter(u => {
      const isPdf = u.mimeType.includes('pdf');
      if (typeFilter === 'pdf' && !isPdf) {
        return false;
      }
      if (typeFilter === 'image' && isPdf) {
        return false;
      }
      if (!q) {
        return true;
      }
      return u.documentName.toLowerCase().includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'date_desc') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (sortMode === 'date_asc') {
        return a.createdAt.localeCompare(b.createdAt);
      }
      if (sortMode === 'size_asc') {
        return a.fileSizeBytes - b.fileSizeBytes;
      }
      return b.fileSizeBytes - a.fileSizeBytes;
    });
  }, [query, sortMode, typeFilter, uploads]);

  const handleView = async (item: ProfileUploadItem) => {
    if (!item.mimeType.startsWith('image/')) {
      Alert.alert(
        item.documentName,
        `Stored encrypted at rest (${Math.max(1, Math.ceil(item.fileSizeBytes / 1024))} KB, ${item.mimeType}). Use Share to open in a PDF viewer.`,
      );
      return;
    }
    try {
      const b64 = await uploadsService.decryptUploadBase64(
        item.encryptedFileName,
      );
      setPreviewTitle(item.documentName);
      setPreviewUri(`data:${item.mimeType};base64,${b64}`);
    } catch (e) {
      Alert.alert(
        'Decryption Error',
        e instanceof Error ? e.message : 'Unable to preview file.',
      );
    }
  };

  const handleShare = async (item: ProfileUploadItem) => {
    try {
      await runWithoutBackgroundLock(() => uploadsService.shareUpload(item));
    } catch (e) {
      Alert.alert(
        'Share Error',
        e instanceof Error ? e.message : 'Unable to share document.',
      );
    }
  };

  const handleDelete = (item: ProfileUploadItem) => {
    Alert.alert(
      'Delete Uploaded Document',
      `Permanently delete "${item.documentName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            uploadsService
              .deleteUpload(item.id, item.encryptedFileName)
              .then(loadUploads)
              .catch(() => {});
          },
        },
      ],
    );
  };

  const sortShortLabel =
    sortMode === 'date_desc'
      ? 'Newest'
      : sortMode === 'date_asc'
        ? 'Oldest'
        : sortMode === 'size_asc'
          ? 'Smallest'
          : 'Largest';

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.background,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader
          title="My Files"
          actionLabel="+ Add New"
          onActionPress={onAddNew}
        />

        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search files..."
            placeholderTextColor={theme.colors.textSecondary}
            accessibilityLabel="Search uploaded documents"
            style={[
              styles.searchInput,
              {
                color: theme.colors.textPrimary,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
          />
          <Pressable
            onPress={() => setFilterModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Sort and filter uploads"
            style={({ pressed }) => [
              styles.filterIconButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={styles.funnelBarWide} />
            <View style={styles.funnelBarMid} />
            <View style={styles.funnelBarSmall} />
          </Pressable>
        </View>

        <View style={styles.categoryRow}>
          {(
            [
              {
                key: 'all' as TypeFilter,
                label: 'All Files',
                count: counts.all,
                dotColor: theme.colors.primary,
              },
              {
                key: 'image' as TypeFilter,
                label: 'Images',
                count: counts.images,
                dotColor: theme.colors.positive,
              },
              {
                key: 'pdf' as TypeFilter,
                label: 'PDFs',
                count: counts.pdfs,
                dotColor: theme.colors.warning,
              },
            ] as const
          ).map(cat => {
            const active = typeFilter === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setTypeFilter(cat.key)}
                style={[
                  styles.catTile,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                    borderWidth: active ? 1.5 : 1,
                  },
                ]}
              >
                <View
                  style={[styles.catBadge, { backgroundColor: cat.dotColor }]}
                />
                <Text
                  style={[
                    theme.typography.bodyStrong,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  {cat.label}
                </Text>
                <Text
                  style={[
                    theme.typography.caption,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {cat.count} {cat.count === 1 ? 'file' : 'files'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.listHeader}>
          <Text
            style={[
              theme.typography.titleMedium,
              { color: theme.colors.textPrimary },
            ]}
          >
            Uploaded Documents
          </Text>
          <Pressable onPress={() => setFilterModalVisible(true)}>
            <Text
              style={[
                theme.typography.caption,
                { color: theme.colors.textSecondary },
              ]}
            >
              {sortShortLabel} ▾
            </Text>
          </Pressable>
        </View>

        {filteredAndSorted.length === 0 ? (
          <EmptyState
            title="No files found"
            description="Tap + to upload Insurance, Passbook, or other personal files."
            actionLabel="Add New"
            onActionPress={onAddNew}
          />
        ) : (
          <View style={styles.fileList}>
            {filteredAndSorted.map(item => {
              const isPdf = item.mimeType.includes('pdf');
              const sizeKb = Math.max(1, Math.ceil(item.fileSizeBytes / 1024));
              const dateStr = isoToDisplayDate(item.createdAt.slice(0, 10));

              return (
                <View
                  key={item.id}
                  style={[
                    styles.fileRow,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      handleView(item).catch(() => {});
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${item.documentName}`}
                    style={({ pressed }) => [
                      styles.fileMainTap,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <View
                      style={[
                        styles.fileIconBox,
                        {
                          backgroundColor: isPdf
                            ? theme.colors.warningSoft
                            : theme.colors.positiveSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.fileIconText,
                          {
                            color: isPdf
                              ? theme.colors.warning
                              : theme.colors.positive,
                          },
                        ]}
                      >
                        {isPdf ? 'PDF' : 'IMG'}
                      </Text>
                    </View>

                    <View style={styles.fileInfo}>
                      <Text
                        style={[
                          theme.typography.bodyStrong,
                          { color: theme.colors.textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {item.documentName}
                      </Text>
                      <Text
                        style={[
                          theme.typography.caption,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {sizeKb} KB · {dateStr}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setMenuItem(item)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Options for ${item.documentName}`}
                    style={({ pressed }) => [
                      styles.dotsButton,
                      { opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dotsText,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      ⋯
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Pressable
        onPress={onAddNew}
        accessibilityRole="button"
        accessibilityLabel="Add new document upload"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: theme.colors.primary,
            bottom: 20 + insets.bottom,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Text style={[styles.fabText, { color: theme.colors.textInverse }]}>
          +
        </Text>
      </Pressable>

      <Modal
        visible={filterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <AppCard style={styles.modalCard}>
            <Text
              style={[
                theme.typography.titleMedium,
                { color: theme.colors.textPrimary },
              ]}
            >
              Sort Uploads By
            </Text>
            {SORT_OPTIONS.map(opt => (
              <AppButton
                key={opt.key}
                label={opt.label}
                variant={sortMode === opt.key ? 'primary' : 'secondary'}
                onPress={() => {
                  setSortMode(opt.key);
                  setFilterModalVisible(false);
                }}
              />
            ))}
            <AppButton
              label="Close"
              variant="secondary"
              onPress={() => setFilterModalVisible(false)}
            />
          </AppCard>
        </View>
      </Modal>

      <Modal
        visible={Boolean(menuItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuItem(null)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setMenuItem(null)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                paddingBottom: 20 + insets.bottom,
              },
            ]}
            onPress={() => {}}
          >
            <View
              style={[
                styles.sheetHandle,
                { backgroundColor: theme.colors.border },
              ]}
            />
            <View style={styles.sheetHeader}>
              <Text
                style={[
                  theme.typography.titleMedium,
                  { color: theme.colors.textPrimary },
                ]}
                numberOfLines={1}
              >
                {menuItem?.documentName}
              </Text>
              {menuItem ? (
                <Text
                  style={[
                    theme.typography.caption,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {Math.max(1, Math.ceil(menuItem.fileSizeBytes / 1024))} KB ·{' '}
                  {isoToDisplayDate(menuItem.createdAt.slice(0, 10))}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                styles.sheetDivider,
                { backgroundColor: theme.colors.border },
              ]}
            />

            {[
              {
                key: 'view',
                label: 'View Document',
                badge: 'VIEW',
                bg: theme.colors.positiveSoft,
                fg: theme.colors.positive,
                onPress: () => {
                  const target = menuItem!;
                  setMenuItem(null);
                  handleView(target).catch(() => {});
                },
              },
              {
                key: 'edit',
                label: 'Edit Name or Replace File',
                badge: 'EDIT',
                bg: theme.colors.primarySoft,
                fg: theme.colors.primary,
                onPress: () => {
                  const target = menuItem!;
                  setMenuItem(null);
                  onEditUpload(target.id);
                },
              },
              {
                key: 'share',
                label: 'Share File',
                badge: 'SHARE',
                bg: theme.colors.primarySoft,
                fg: theme.colors.primary,
                onPress: () => {
                  const target = menuItem!;
                  setMenuItem(null);
                  handleShare(target).catch(() => {});
                },
              },
              {
                key: 'delete',
                label: 'Delete Permanently',
                badge: 'DEL',
                bg: theme.colors.dangerSoft,
                fg: theme.colors.danger,
                onPress: () => {
                  const target = menuItem!;
                  setMenuItem(null);
                  handleDelete(target);
                },
              },
            ].map((action, idx) => (
              <Pressable
                key={action.key}
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.sheetRow,
                  idx < 3
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.colors.border,
                      }
                    : null,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <View style={[styles.sheetBadge, { backgroundColor: action.bg }]}>
                  <Text style={[styles.sheetBadgeText, { color: action.fg }]}>
                    {action.badge}
                  </Text>
                </View>
                <Text
                  style={[
                    theme.typography.bodyStrong,
                    {
                      color:
                        action.key === 'delete'
                          ? theme.colors.danger
                          : theme.colors.textPrimary,
                    },
                  ]}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}

            <Pressable
              onPress={() => setMenuItem(null)}
              style={({ pressed }) => [
                styles.sheetCancel,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.bodyStrong,
                  { color: theme.colors.textPrimary },
                ]}
              >
                Cancel
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={Boolean(previewUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <View style={styles.modalBackdrop}>
          <AppCard style={styles.modalCard}>
            <Text
              style={[
                theme.typography.titleMedium,
                { color: theme.colors.textPrimary },
              ]}
            >
              {previewTitle}
            </Text>
            {previewUri ? (
              <Image
                source={{ uri: previewUri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}
            <AppButton
              label="Close Preview"
              onPress={() => setPreviewUri(null)}
            />
          </AppCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 96,
    gap: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 23,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  filterIconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  funnelBarWide: {
    width: 18,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#64748B',
  },
  funnelBarMid: {
    width: 12,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#64748B',
  },
  funnelBarSmall: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#64748B',
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  catTile: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  catBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    marginBottom: 4,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fileList: {
    gap: 10,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  fileMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileIconText: {
    fontSize: 12,
    fontWeight: '800',
  },
  fileInfo: {
    flex: 1,
    gap: 2,
  },
  dotsButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotsText: {
    fontSize: 22,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
  },
  fabText: {
    fontSize: 28,
    fontWeight: '500',
    lineHeight: 30,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    gap: 10,
  },
  previewImage: {
    width: '100%',
    height: 340,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 4,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  sheetHeader: {
    paddingBottom: 10,
    gap: 2,
  },
  sheetDivider: {
    height: 1,
    marginBottom: 4,
  },
  sheetRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sheetBadge: {
    width: 48,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sheetCancel: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
