import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDocumentUseCases } from '../../../app/composition/useDocumentUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';
import {
  displayDateToIso,
  formatDateInput,
  isoToDisplayDate,
} from '../../../shared/utils/dateFormat';
import { DocumentType } from '../domain/entities/Document';
import { DOCUMENT_TYPE_LABELS } from '../domain/use-cases/DocumentUseCases';

interface AddEditDocumentScreenProps {
  documentId?: string;
  onSaved: () => void;
}

const DOCUMENT_TYPES: DocumentType[] = [
  DocumentType.DrivingLicence,
  DocumentType.PAN,
  DocumentType.Aadhaar,
  DocumentType.Passport,
  DocumentType.VoterId,
  DocumentType.Other,
];

export function AddEditDocumentScreen({
  documentId,
  onSaved,
}: AddEditDocumentScreenProps) {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const documentUseCases = useDocumentUseCases();

  const [documentType, setDocumentType] = useState<DocumentType>(
    DocumentType.DrivingLicence,
  );
  const [displayName, setDisplayName] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [notes, setNotes] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) {
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const existing = await documentUseCases.getDocumentDetail(documentId);
        if (!existing || !mounted) {
          return;
        }
        setDocumentType(existing.documentType);
        setDisplayName(existing.displayName);
        setDocumentNumber(existing.documentNumber);
        setHolderName(existing.holderName ?? '');
        setIssueDate(isoToDisplayDate(existing.issueDate));
        setExpiryDate(isoToDisplayDate(existing.expiryDate));
        setIssuingAuthority(existing.issuingAuthority ?? '');
        setNotes(existing.notes ?? '');
        setDirty(false);
      } catch (e) {
        if (mounted) {
          setError(
            e instanceof Error ? e.message : 'Unable to load document.',
          );
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [documentId, documentUseCases]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (!dirty || saving) {
        return;
      }
      event.preventDefault();
      Alert.alert(
        'Discard unsaved changes?',
        'You have unsaved document changes. Leave without saving?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => navigation.dispatch(event.data.action),
          },
        ],
      );
    });
    return unsubscribe;
  }, [dirty, navigation, saving]);

  const markDirty =
    <T,>(setter: React.Dispatch<React.SetStateAction<T>>) =>
    (value: T) => {
      setDirty(true);
      setter(value);
    };

  const handleSave = async () => {
    setError(null);
    const isoIssue = issueDate.trim() ? displayDateToIso(issueDate) : null;
    if (issueDate.trim() && !isoIssue) {
      setError('Issue date must be a valid dd-MM-yyyy date.');
      return;
    }
    const isoExpiry = expiryDate.trim() ? displayDateToIso(expiryDate) : null;
    if (expiryDate.trim() && !isoExpiry) {
      setError('Expiry date must be a valid dd-MM-yyyy date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        documentType,
        displayName,
        documentNumber,
        holderName,
        issueDate: isoIssue,
        expiryDate: isoExpiry,
        issuingAuthority,
        notes,
      };
      if (documentId) {
        await documentUseCases.updateDocument(documentId, payload);
      } else {
        await documentUseCases.createDocument(payload);
      }
      setDirty(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save document.');
      setSaving(false);
    }
  };

  const inputStyle = [
    styles.input,
    {
      color: theme.colors.textPrimary,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.radius.sm,
    },
  ];

  return (
    <ScreenContainer>
      {documentType === DocumentType.Aadhaar ? (
        <AppCard style={styles.noticeCard}>
          <StatusBadge label="Sensitive Record Notice" tone="warning" />
          <Text
            style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
          >
            Aadhaar is highly sensitive. Store it only if you deliberately
            choose to do so. Numbers are encrypted at rest and masked by
            default.
          </Text>
        </AppCard>
      ) : null}

      <AppCard style={styles.form}>
        <Text
          style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
        >
          Document Type
        </Text>
        <View style={styles.chipRow}>
          {DOCUMENT_TYPES.map(type => (
            <AppButton
              key={type}
              label={DOCUMENT_TYPE_LABELS[type]}
              variant={documentType === type ? 'primary' : 'secondary'}
              onPress={() => markDirty(setDocumentType)(type)}
              style={styles.chipButton}
            />
          ))}
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Display Name *
          </Text>
          <TextInput
            value={displayName}
            onChangeText={markDirty(setDisplayName)}
            placeholder="e.g. Personal PAN Card"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Document Number *
          </Text>
          <TextInput
            value={documentNumber}
            onChangeText={markDirty(setDocumentNumber)}
            placeholder="Enter document number"
            placeholderTextColor={theme.colors.textSecondary}
            autoCapitalize="characters"
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Holder Name
          </Text>
          <TextInput
            value={holderName}
            onChangeText={markDirty(setHolderName)}
            placeholder="Full name on document"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.row}>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Issue Date (dd-MM-yyyy)
            </Text>
            <TextInput
              value={issueDate}
              onChangeText={val => {
                setDirty(true);
                setIssueDate(prev => formatDateInput(val, prev));
              }}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="dd-MM-yyyy"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Expiry Date (dd-MM-yyyy)
            </Text>
            <TextInput
              value={expiryDate}
              onChangeText={val => {
                setDirty(true);
                setExpiryDate(prev => formatDateInput(val, prev));
              }}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="dd-MM-yyyy"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Issuing Authority
          </Text>
          <TextInput
            value={issuingAuthority}
            onChangeText={markDirty(setIssuingAuthority)}
            placeholder="Optional"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Notes
          </Text>
          <TextInput
            value={notes}
            onChangeText={markDirty(setNotes)}
            placeholder="Optional notes"
            placeholderTextColor={theme.colors.textSecondary}
            multiline
            style={[inputStyle, styles.multiline]}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            style={[theme.typography.bodyStrong, { color: theme.colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        <AppButton
          label={saving ? 'Encrypting & Saving...' : 'Save Document'}
          onPress={saving ? () => {} : handleSave}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  noticeCard: {
    gap: 6,
  },
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipButton: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  multiline: {
    minHeight: 80,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
});
