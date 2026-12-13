import 'package:flutter_test/flutter_test.dart';
import 'package:kanaku_mobile/core/api_client.dart';

void main() {
  test('ApiException formats message cleanly', () {
    final ex = ApiException('UNAUTHORIZED', 'Authentication required.');
    expect(ex.code, 'UNAUTHORIZED');
    expect(ex.toString(), 'Authentication required.');
  });
}
