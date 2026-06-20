import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';

interface ZegoRoomControlsProps {
  micEnabled: boolean;
  cameraEnabled: boolean;
  showCamera?: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onEnd: () => void;
}

function ZegoRoomControls({
  micEnabled,
  cameraEnabled,
  showCamera = true,
  onToggleMic,
  onToggleCamera,
  onEnd,
}: ZegoRoomControlsProps) {
  return (
    <View style={styles.bar}>
      <TouchableOpacity
        style={[styles.btn, micEnabled && styles.btnActive]}
        onPress={onToggleMic}
        activeOpacity={0.85}
        accessibilityLabel={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
      >
        {micEnabled ? <Mic size={20} color="#FFF" /> : <MicOff size={20} color="#FF6B6B" />}
        <Text style={styles.btnLabel}>{micEnabled ? 'Mic' : 'Muted'}</Text>
      </TouchableOpacity>

      {showCamera ? (
        <TouchableOpacity
          style={[styles.btn, cameraEnabled && styles.btnActive]}
          onPress={onToggleCamera}
          activeOpacity={0.85}
          accessibilityLabel={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
        >
          {cameraEnabled ? <Video size={20} color="#FFF" /> : <VideoOff size={20} color="#FF6B6B" />}
          <Text style={styles.btnLabel}>{cameraEnabled ? 'Video' : 'Cam off'}</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity style={styles.endBtn} onPress={onEnd} activeOpacity={0.85} accessibilityLabel="Leave room">
        <LinearGradient colors={['#FF2D55', '#FF4757']} style={styles.endBtnGrad}>
          <PhoneOff size={18} color="#FFF" />
          <Text style={styles.endLabel}>End</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(8,8,20,0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(123,97,255,0.25)',
  },
  btn: {
    minWidth: 72,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    gap: 2,
  },
  btnActive: {
    backgroundColor: 'rgba(123,97,255,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(123,97,255,0.5)',
  },
  btnLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '600',
  },
  endBtn: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  endBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 22,
  },
  endLabel: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default React.memo(ZegoRoomControls);
