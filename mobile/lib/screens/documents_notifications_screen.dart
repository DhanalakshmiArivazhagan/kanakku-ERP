import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class DocumentsNotificationsScreen extends StatefulWidget {
  final String? vesselId;
  const DocumentsNotificationsScreen({super.key, this.vesselId});

  @override
  State<DocumentsNotificationsScreen> createState() => _DocumentsNotificationsScreenState();
}

class _DocumentsNotificationsScreenState extends State<DocumentsNotificationsScreen> {
  List<Map<String, dynamic>> _expiringDocs = [];
  List<Map<String, dynamic>> _notifications = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final docs = await api.get('/documents/expiring?days=30') as List;
      final notifs = await api.get('/notifications?page=0&size=20') as List;
      setState(() {
        _expiringDocs = docs.cast<Map<String, dynamic>>();
        _notifications = notifs.cast<Map<String, dynamic>>();
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    try {
      final api = context.read<ApiClient>();
      await api.post('/notifications/read-all', {});
      await _load();
    } catch (_) {}
  }

  Future<void> _addDocument() async {
    if (widget.vesselId == null) return;
    final labelCtrl = TextEditingController(text: 'Vessel Licence');
    final numCtrl = TextEditingController();
    final expCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Save Vessel Document'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: labelCtrl, decoration: const InputDecoration(labelText: 'Document Label')),
            TextField(controller: numCtrl, decoration: const InputDecoration(labelText: 'Document Number')),
            TextField(controller: expCtrl, decoration: const InputDecoration(labelText: 'Expiry Date (YYYY-MM-DD)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vesselId}/documents', {
        'docType': 'licence',
        'label': labelCtrl.text.trim(),
        'docNumber': numCtrl.text.trim(),
        'expiryDate': expCtrl.text.trim().isEmpty ? null : expCtrl.text.trim(),
        'notify30': true,
        'notify15': true,
      });
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    return Stack(
      children: [
        RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(12),
            children: [
              const Text('Expiring Documents (30 days)', style: TextStyle(fontWeight: FontWeight.bold)),
              if (_expiringDocs.isEmpty) const ListTile(title: Text('No documents expiring soon.')),
              ..._expiringDocs.map((d) => Card(
                    child: ListTile(
                      title: Text(d['label']?.toString() ?? 'Document'),
                      subtitle: Text('Expiry: ${d['expiryDate']}'),
                      trailing: const Icon(Icons.warning_amber, color: Color(0xFFFFD166)),
                    ),
                  )),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Notifications', style: TextStyle(fontWeight: FontWeight.bold)),
                  if (_notifications.isNotEmpty)
                    TextButton(onPressed: _markAllRead, child: const Text('Mark all read')),
                ],
              ),
              if (_notifications.isEmpty) const ListTile(title: Text('No notifications.')),
              ..._notifications.map((n) => Card(
                    child: ListTile(
                      title: Text(n['title']?.toString() ?? ''),
                      subtitle: Text(n['body']?.toString() ?? n['message']?.toString() ?? ''),
                    ),
                  )),
            ],
          ),
        ),
        if (widget.vesselId != null)
          Positioned(
            right: 16,
            bottom: 16,
            child: FloatingActionButton(
              onPressed: _addDocument,
              child: const Icon(Icons.note_add),
            ),
          ),
      ],
    );
  }
}
